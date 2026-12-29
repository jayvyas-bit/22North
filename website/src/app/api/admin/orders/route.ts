import { z } from "zod";
import { requireAdmin, adminStatus, managerRefundLimit } from "../../../../server/admin";
import { can, mayRefund } from "../../../../server/permissions";
import { logAdmin } from "../../../../server/audit";
import { after } from "next/server";
import { sendShipped, sendDelivered, sendCancelled, sendRefunded, sendAddressRequest } from "../../../../server/email";
import { report } from "../../../../server/errors";
import { orders } from "../../../../server/orders";
import { supabase, supabaseConfigured } from "../../../../server/supabase";
import { chooseCourier, configuredCouriers, courierAdapter, courierName, courierOf, quoteAll } from "../../../../server/couriers";
import { refundOrder } from "../../../../server/refunds";
import { lowStockAt, canMove, hasAwb, isClaim } from "../../../../server/order-flow";
import { isUnknown } from "../../../../server/http";
import { REASON_CODES } from "../../../../server/cancel-reasons";
import { readJson } from "../../../../server/admin-input";
import { allow, tooMany } from "../../../../server/ratelimit";

export const dynamic = "force-dynamic";
const H = { "cache-control": "no-store" };
const Act = z.object({ id: z.string().regex(/^22N-[0-9A-F]{8}$/), action: z.enum(["ship", "cancel_shipment", "refund", "request_address"]), courier: z.enum(["delhivery", "shadowfax"]).optional(), reason: z.enum(REASON_CODES).optional() }).strict();
const Q = z.object({ status: z.string().max(30).regex(/^[a-z_]*$/).optional(), q: z.string().max(200).optional() });
const fail = (status: number, error: string, message: string, extra: Record<string, unknown> = {}) => Response.json({ error, message, ...extra }, { status, headers: H });
const Patch = z.object({ id: z.string().regex(/^22N-[0-9A-F]{8}$/), status: z.enum(["placed", "paid", "packed", "shipped", "delivered", "cancelled", "refunded"]).optional(), trackingRef: z.string().trim().max(80).refine((v) => !isClaim(v), "reserved").optional(), note: z.string().max(2000).optional(), codConfirmed: z.boolean().optional(), reason: z.enum(REASON_CODES).optional() }).strict();

export async function GET(req: Request) {
  const st = await adminStatus(req);
  if (st.who && st.mfaBlocked) return Response.json({ error: "mfa_required" }, { status: 401, headers: H });
  const who = st.who;
  if (!who) return Response.json({ error: "forbidden" }, { status: 403, headers: H });
  const deny = () => Response.json({ error: "forbidden" }, { status: 403, headers: H });
  const id = new URL(req.url).searchParams.get("address");
  if (id && /^22N-[0-9A-F]{8}$/.test(id)) return !can(who.role, "orders.view") ? deny() :  Response.json({ address: await orders.address(id) }, { headers: H });
  const sp = new URL(req.url).searchParams, view = sp.get("view");
  if (view === "purgeable") { // how many orders the Clean up button would erase
    if (who.role !== "owner") return deny();
    try { return Response.json({ count: (await orders.purgeable()).length }, { headers: H }); }
    catch (e) { await report(e, { where: "admin.orders.purgeable" }); return fail(503, "db_failed", "Could not check. Try again in a minute."); }
  }
  if (view === "couriers") return Response.json({ configured: configuredCouriers() }, { headers: H }); // which couriers are set up: the screens only show a comparison when there are two
  const qid = sp.get("quotes");
  if (qid && /^22N-[0-9A-F]{8}$/.test(qid)) { // both couriers' prices for one order. Asked live, kept a minute in memory, never saved.
    if (!can(who.role, "orders.ship")) return deny();
    const configured = configuredCouriers();
    if (configured.length < 2) return Response.json({ configured, quotes: [] }, { headers: H });
    try {
      const [o, addr] = await Promise.all([orders.get(qid), orders.address(qid)]);
      if (!o || !addr) return Response.json({ error: "not_found" }, { status: 404, headers: H });
      const quotes = await quoteAll(o, addr);
      return Response.json({ configured, quotes, cheapest: quotes.find((q) => q.cheapest)?.courier ?? null }, { headers: H });
    } catch (e) { await report(e, { where: "admin.orders.quotes" }); return Response.json({ configured, quotes: [] }, { headers: H }); } // prices are a bonus: never block shipping
  }
  const REVENUE = ["placed", "paid", "packed", "shipped", "delivered"], D = 86_400_000;
  if (view === "overview") { // cheap: runs every minute for the sidebar badges
    const count = async (table: string, f: (q: any) => any) => { if (!supabaseConfigured()) return 0; const r = await f(supabase().from(table).select(table === "inventory" ? "line_key" : "id", { count: "exact", head: true })); return r.count ?? 0; };
    const [counts, messages, returns, reviews] = await Promise.all([orders.counts(), count("contact_messages", (q) => q.eq("handled", false)), count("return_requests", (q) => q.eq("status", "requested")), count("reviews", (q) => q.eq("status", "pending"))]);
    const low = await count("inventory", (q) => q.lte("on_hand", lowStockAt())).catch(() => 0); // tracked items at or under the low-stock line (sold out included)
    return Response.json({ email: who.email, role: who.role, counts, badges: { orders: counts.ship ?? 0, messages, returns, reviews, inventory: low } }, { headers: H });
  }
  if (view === "dashboard") {
    if (!can(who.role, "dashboard.view")) return deny();
    const now = Date.now(), { rows, truncated } = await orders.light(new Date(now - 60 * D).toISOString(), 20000);
    const sales = rows.filter((o) => REVENUE.includes(o.status)), age = (o: { createdAt: string }) => now - new Date(o.createdAt).getTime();
    const cur = sales.filter((o) => age(o) < 30 * D), prev = sales.filter((o) => age(o) >= 30 * D);
    const sum = (x: { totalPaise: number }[]) => x.reduce((n, o) => n + o.totalPaise, 0);
    const dayKey = (t: number) => new Date(t).toISOString().slice(0, 10);
    const bars = Array.from({ length: 14 }, (_, i) => { const t = now - (13 - i) * D; const k = dayKey(t); return { label: new Date(t).getUTCDate(), v: sum(sales.filter((o) => dayKey(new Date(o.createdAt).getTime()) === k)) }; });
    const recent = (await orders.page({ offset: 0, limit: 6 })).rows;
    return Response.json({ truncated, stats: { rev: sum(cur), prevRev: sum(prev), n: cur.length, prevN: prev.length, cod: cur.filter((o) => o.method === "cod").length, bars }, recent }, { headers: H });
  }
  if (view === "customers") {
    if (!can(who.role, "customers.view")) return deny();
    const { rows, truncated } = await orders.light(null, 20000), m = new Map<string, { email: string; n: number; spent: number; last: string }>();
    for (const o of rows) { const k = o.email.toLowerCase(), c = m.get(k) ?? { email: k, n: 0, spent: 0, last: o.createdAt }; c.n++; if (REVENUE.includes(o.status)) c.spent += o.totalPaise; if (o.createdAt > c.last) c.last = o.createdAt; m.set(k, c); }
    const all = [...m.values()].sort((a, b) => b.spent - a.spent);
    return Response.json({ truncated, total: all.length, repeat: all.filter((c) => c.n > 1).length, customers: all.slice(0, 500) }, { headers: H });
  }
  if (!can(who.role, "orders.view")) return deny();
  const limit = 50, pg = Math.max(1, Math.min(10_000, Number(sp.get("page")) || 1));
  const qq = Q.safeParse({ status: sp.get("status") || undefined, q: sp.get("q") || undefined });
  if (!qq.success) return Response.json({ error: "invalid" }, { status: 422, headers: H });
  const { rows, total } = await orders.page({ status: qq.data.status, q: qq.data.q, offset: (pg - 1) * limit, limit });
  return Response.json({ email: who.email, role: who.role, orders: rows, total, page: pg, pages: Math.max(1, Math.ceil(total / limit)) }, { headers: H });
}
export async function PATCH(req: Request) {
  const who = await requireAdmin(req, "orders.view");
  if (!who) return Response.json({ error: "forbidden" }, { status: 403, headers: H });
  if (!(await allow(req, "admin-orders", 240, 60))) return tooMany();
  const raw = await readJson(req, 2000);
  const act = Act.safeParse(raw);
  const no = (error = "forbidden") => Response.json({ error }, { status: 403, headers: H });
  if (act.success) {
    if (act.data.action === "refund" ? !can(who.role, "orders.refund") : act.data.action === "request_address" ? !can(who.role, "orders.manage") : !can(who.role, "orders.ship")) return no();
    let o;
    try { o = await orders.get(act.data.id); } catch (e) { await report(e, { where: "admin.orders.get" }); return fail(503, "db_failed", "Could not reach the database. Try again in a minute."); }
    if (!o) return fail(404, "not_found", "That order was not found.");
    if (act.data.action === "request_address") {
      if (o.trackingRef || !["placed", "paid"].includes(o.status)) return fail(409, "too_late", "This order is already packed or shipped, so the customer can no longer change the address. Edit it yourself instead.");
      if (!(await orders.setAddressRequested(o.id, true).catch(() => false))) return fail(503, "needs_migration", "The database needs its small update (migration 0035_address_request) before this can be used. Ask your developer to run it.");
      await logAdmin(who.email, "address requested", o.id, "customer asked to complete the address");
      const sent = await sendAddressRequest(o).catch(() => false);
      if (!sent) await logAdmin(who.email, "email not sent", o.id, "address request email failed or email is not set up");
      return Response.json({ ok: true, emailed: sent }, { headers: H });
    }
    if (act.data.action === "refund") {
      if (who.role !== "owner") return fail(403, "owner_only", "Only the owner can refund a whole order."); // money goes out only on an owner's say
      const left = o.totalPaise - (await orders.refunded(o.id));
      if (left > 0 && !mayRefund(who.role, left, await managerRefundLimit())) return no("over_refund_limit"); // managers can refund up to the limit set in Team
      const r = await refundOrder(o, left, who.email);
      if (r.status === 200 && act.data.reason) await logAdmin(who.email, "reason", o.id, act.data.reason);
      if (r.status === 200) after(async () => { const f = await orders.get(o.id); if (f && !(await sendRefunded(f, act.data.reason))) await logAdmin(who.email, "email not sent", o.id, "refund email to the customer failed or email is not set up"); });
      return Response.json(r.body, { status: r.status, headers: H });
    }
    if (act.data.action === "cancel_shipment") {
      const awb = o.trackingRef, courier = courierOf(o), cn = courierName(courier), ad = courierAdapter(courier);
      if (!hasAwb(awb) || !ad.configured()) return fail(409, "no_shipment", "There is no shipment to cancel.");
      try { await ad.cancel(awb!); } catch (e) {
        await report(e, { where: "admin.cancel_shipment", extra: { order: o.id } });
        return fail(502, "courier_failed", isUnknown(e) ? `${cn} did not answer. The shipment was not changed here. Try again in a minute.` : `${cn} refused it: ${e instanceof Error ? e.message : "no detail"}`, { detail: e instanceof Error ? e.message : undefined });
      }
      try { await orders.update(o.id, { trackingRef: "", courier: null, expectTracking: awb!, ...(o.status === "shipped" ? { status: "packed" as const } : {}) }); }
      catch (e) { await report(e, { where: "admin.cancel_shipment.save", extra: { order: o.id } }); await logAdmin(who.email, "SHIPMENT CANCELLED, ORDER NOT UPDATED", o.id, `AWB ${awb} is cancelled at ${cn} but the order still shows it. Clear the tracking by hand.`); return fail(500, "save_failed", `${cn} cancelled the shipment, but the order could not be updated. Clear the tracking number by hand.`); }
      await logAdmin(who.email, "cancel shipment", o.id, awb!);
      return Response.json({ ok: true }, { headers: H });
    }
    const asked = act.data.courier ?? null, list = configuredCouriers();
    if (!list.length) return fail(503, "courier_not_configured", "Delhivery is not set up on the server. Add the Delhivery keys in Vercel first.");
    if (asked && !list.includes(asked)) return fail(503, "courier_not_configured", `${courierName(asked)} is not set up on the server. Choose another courier, or add its keys in Vercel first.`);
    if (hasAwb(o.trackingRef)) return fail(409, "already_shipped", "This order already has a shipment.", { awb: o.trackingRef });
    if (!["paid", "placed", "packed"].includes(o.status)) return fail(409, "not_ready", `A ${o.status.replace("_", " ")} order cannot be shipped. Only paid or placed orders can.`, { status: o.status });
    if ((await orders.refunded(o.id).catch(() => 0)) > 0) return fail(409, "refund_started", "This order has a refund in progress or already paid out. Check Razorpay and the activity log before shipping it.");
    const addr = await orders.address(o.id);
    if (!addr) return fail(409, "no_address", "This order has no delivery address.");
    let courier = (await chooseCourier(o, addr, asked)) ?? "delhivery";
    if (courier !== "delhivery" && !(await orders.courierSaved().catch(() => false))) { // no column to remember it in: never book a courier we could forget
      if (asked || !list.includes("delhivery")) return fail(409, "needs_migration", `${courierName(courier)} cannot be used yet: the database needs its small update (migration 0027_courier). Ship with Delhivery for now, or ask your developer to run it.`);
      courier = "delhivery";
    }
    const cn = courierName(courier), ad = courierAdapter(courier);
    // Reserve the booking first: a second click or a second admin gets "already being booked" instead of a second courier shipment.
    const claim = await orders.claimShipment(o.id).catch(() => null);
    if (!claim) { const now = await orders.get(o.id).catch(() => null); return hasAwb(now?.trackingRef) ? fail(409, "already_shipped", "This order already has a shipment.", { awb: now?.trackingRef }) : isClaim(now?.trackingRef) ? fail(409, "busy", "A shipment for this order is being created right now. Wait a minute and reload.") : fail(409, "not_ready", "This order cannot be shipped right now. Reload and check its status."); }
    let awb: string;
    try { ({ awb } = await ad.create(o, addr)); }
    catch (e) {
      console.error("shipment failed:", e instanceof Error ? e.message : e);
      await report(e, { where: "admin.ship", extra: { order: o.id } });
      if (isUnknown(e)) { // The courier may have booked it. Keep the reservation (it lapses in 2 minutes) and say so, rather than risk booking twice.
        await logAdmin(who.email, "SHIPMENT UNCONFIRMED", o.id, `${cn}: ${e instanceof Error ? e.message : "no answer"} Check ${cn} for this order before retrying.`);
        return fail(504, "courier_unconfirmed", `${cn} did not answer, so the shipment may or may not exist. Check ${cn} for this order before trying again.`);
      }
      await orders.releaseClaim(o.id, claim).catch(() => {});
      return fail(502, "courier_failed", `${cn} refused it: ${(e instanceof Error ? e.message : "no detail").replace(/^\w+ \d+: /, "")}`, { detail: e instanceof Error ? e.message : undefined });
    }
    let saved = false;
    try { saved = await orders.update(o.id, { status: "packed", trackingRef: awb, courier, expectTracking: claim }); } catch (e) { await report(e, { where: "admin.ship.save", extra: { order: o.id, awb } }); }
    if (!saved) {
      await logAdmin(who.email, "SHIPMENT BOOKED, NOT SAVED", o.id, `${cn} gave AWB ${awb} but the order was not updated. Add this tracking number to the order by hand.`);
      return fail(500, "save_failed", `${cn} booked the shipment (tracking number ${awb}) but the order could not be updated. Add that number to the order by hand. Do not book again.`, { awb });
    }
    await logAdmin(who.email, "ship", o.id, courier === "delhivery" ? awb : `${cn}: ${awb}`); // "Shipped" is set when the courier reports pickup
    return Response.json({ ok: true, awb, courier }, { headers: H });
  }
  const p = Patch.safeParse(raw);
  if (!p.success) return Response.json({ error: "invalid" }, { status: 422, headers: H });
  const { id, reason, ...patch } = p.data;
  if (patch.status === "refunded" && !can(who.role, "orders.refund")) return no("owner_only");
  if (patch.status === "paid" && !can(who.role, "orders.markpaid")) return no("owner_only"); // only the owner and managers can say money arrived
  if (patch.status && patch.status !== "refunded" && patch.status !== "paid" && !can(who.role, ["packed", "shipped", "delivered"].includes(patch.status) ? "orders.ship" : "orders.manage")) return no();
  if (patch.trackingRef !== undefined && !can(who.role, "orders.ship")) return no();
  if ((patch.note !== undefined || patch.codConfirmed !== undefined) && !can(who.role, "orders.manage")) return no();
  const before = await orders.get(id).catch(() => null);
  if (!before) return fail(404, "not_found", "That order was not found.");
  if (patch.status && !canMove(before.status, patch.status)) return fail(409, "bad_move", `A ${before.status.replace("_", " ")} order cannot be changed to ${patch.status}. Reload to see its current status.`);
  if (patch.status === "refunded" && !mayRefund(who.role, before.totalPaise, await managerRefundLimit())) return no("over_refund_limit");
  if (patch.status === "cancelled" && before.method === "online" && ["paid", "packed"].includes(before.status) && (await orders.refunded(id)) < before.totalPaise) return Response.json({ error: "refund_first", detail: "This order is paid. Use Refund, which also puts the stock back." }, { status: 409, headers: H });
  let ok: boolean;
  try { ok = await orders.update(id, { ...patch, ...(patch.status && patch.status !== before.status ? { from: before.status as never } : {}) }); }
  catch (e) { await report(e, { where: "admin.orders.patch", extra: { order: id } }); return fail(503, "db_failed", "Could not save. Nothing was changed. Try again in a minute."); }
  if (!ok) return fail(409, "changed", "This order was changed by someone (or the courier) while you were looking. Reload and try again.");
  const changed = !patch.status || before.status !== patch.status;
  if (changed) await logAdmin(who.email, patch.codConfirmed !== undefined ? (patch.codConfirmed ? "cod confirmed" : "cod unconfirmed") : patch.note !== undefined ? "note" : patch.status ? "status" : "tracking", id, patch.status ? `${before.status} to ${patch.status}${reason ? `, reason: ${reason}` : ""}` : patch.trackingRef ?? (patch.codConfirmed !== undefined ? "" : undefined) ?? (patch.note ? patch.note.slice(0, 120) : "cleared"));
  if (before && patch.status && before.status !== patch.status) {
    const send = patch.status === "shipped" ? sendShipped : patch.status === "delivered" ? sendDelivered : patch.status === "cancelled" && before.status !== "awaiting_payment" ? ((o: Parameters<typeof sendCancelled>[0]) => sendCancelled(o, reason)) : null;
    if (send) after(async () => { const o = await orders.get(id); if (o && !(await send(o))) await logAdmin(who.email, "email not sent", id, `${patch.status} email to the customer failed or email is not set up`); });
  }
  return Response.json({ ok }, { headers: H });
}

/** Erases every unpaid or cancelled order that has no money, shipment or invoice behind it. Owner only, and the owner must type DELETE. */
export async function DELETE(req: Request) {
  const who = await requireAdmin(req, "orders.view");
  if (!who || who.role !== "owner") return Response.json({ error: "forbidden" }, { status: 403, headers: H });
  if (!(await allow(req, "admin-orders-purge", 5, 60))) return tooMany();
  const body = z.object({ confirm: z.literal("DELETE") }).strict().safeParse(await readJson(req, 500));
  if (!body.success) return fail(422, "confirm", "Type DELETE to confirm.");
  try {
    const ids = await orders.purgeable();
    const n = ids.length ? await orders.purge(ids) : 0;
    await logAdmin(who.email, "orders cleaned up", `${n} orders`, ids.slice(0, 20).join(", ").slice(0, 280));
    return Response.json({ ok: true, deleted: n }, { headers: H });
  } catch (e) { await report(e, { where: "admin.orders.purge" }); return fail(503, "db_failed", "Could not clean up. Nothing more was deleted. Try again in a minute."); }
}
