import { z } from "zod";
import { requireAdmin, adminStatus } from "../../../../server/admin";
import { logAdmin } from "../../../../server/audit";
import { after } from "next/server";
import { sendShipped, sendDelivered, sendCancelled, sendRefunded } from "../../../../server/email";
import { report } from "../../../../server/errors";
import { orders } from "../../../../server/orders";
import { supabase, supabaseConfigured } from "../../../../server/supabase";
import { refundPayment, razorpayConfigured } from "../../../../server/razorpay";
import { createShipment, cancelShipment, delhiveryConfigured } from "../../../../server/delhivery";

export const dynamic = "force-dynamic";
const H = { "cache-control": "no-store" };
const Act = z.object({ id: z.string().regex(/^22N-[0-9A-F]{8}$/), action: z.enum(["ship", "cancel_shipment", "refund"]) }).strict();
const Patch = z.object({ id: z.string().regex(/^22N-[0-9A-F]{8}$/), status: z.enum(["placed", "paid", "packed", "shipped", "delivered", "cancelled", "refunded"]).optional(), trackingRef: z.string().max(80).optional(), note: z.string().max(2000).optional(), codConfirmed: z.boolean().optional() }).strict();

export async function GET(req: Request) {
  const st = await adminStatus(req);
  if (st.who && st.mfaBlocked) return Response.json({ error: "mfa_required" }, { status: 401, headers: H });
  const who = st.who;
  if (!who) return Response.json({ error: "forbidden" }, { status: 403, headers: H });
  const id = new URL(req.url).searchParams.get("address");
  if (id && /^22N-[0-9A-F]{8}$/.test(id)) return Response.json({ address: await orders.address(id) }, { headers: H });
  const sp = new URL(req.url).searchParams, view = sp.get("view");
  const REVENUE = ["placed", "paid", "packed", "shipped", "delivered"], D = 86_400_000;
  if (view === "overview") { // cheap: runs every minute for the sidebar badges
    const count = async (table: string, f: (q: any) => any) => { if (!supabaseConfigured()) return 0; const r = await f(supabase().from(table).select("id", { count: "exact", head: true })); return r.count ?? 0; };
    const [counts, messages, returns, reviews] = await Promise.all([orders.counts(), count("contact_messages", (q) => q.eq("handled", false)), count("return_requests", (q) => q.eq("status", "requested")), count("reviews", (q) => q.eq("status", "pending"))]);
    return Response.json({ email: who.email, role: who.role, counts, badges: { orders: counts.ship ?? 0, messages, returns, reviews } }, { headers: H });
  }
  if (view === "dashboard") {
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
    const { rows, truncated } = await orders.light(null, 20000), m = new Map<string, { email: string; n: number; spent: number; last: string }>();
    for (const o of rows) { const k = o.email.toLowerCase(), c = m.get(k) ?? { email: k, n: 0, spent: 0, last: o.createdAt }; c.n++; if (REVENUE.includes(o.status)) c.spent += o.totalPaise; if (o.createdAt > c.last) c.last = o.createdAt; m.set(k, c); }
    const all = [...m.values()].sort((a, b) => b.spent - a.spent);
    return Response.json({ truncated, total: all.length, repeat: all.filter((c) => c.n > 1).length, customers: all.slice(0, 500) }, { headers: H });
  }
  const limit = 50, pg = Math.max(1, Math.min(10_000, Number(sp.get("page")) || 1));
  const { rows, total } = await orders.page({ status: sp.get("status") || undefined, q: sp.get("q") || undefined, offset: (pg - 1) * limit, limit });
  return Response.json({ email: who.email, role: who.role, orders: rows, total, page: pg, pages: Math.max(1, Math.ceil(total / limit)) }, { headers: H });
}
export async function PATCH(req: Request) {
  const who = await requireAdmin(req, "staff");
  if (!who) return Response.json({ error: "forbidden" }, { status: 403, headers: H });
  const text = await req.text();
  let raw: unknown = null;
  try { if (text.length < 2000) raw = JSON.parse(text); } catch { /* invalid */ }
  const act = Act.safeParse(raw);
  if (act.success) {
    const o = await orders.get(act.data.id);
    if (!o) return Response.json({ error: "not_found" }, { status: 404, headers: H });
    if (act.data.action === "refund") {
      if (who.role !== "owner") return Response.json({ error: "owner_only" }, { status: 403, headers: H }); // money goes out only on an owner's say
      const ref = await orders.paymentRef(o.id);
      if (o.method !== "online" || !ref?.startsWith("pay_") || !["paid", "packed", "shipped", "delivered", "cancelled"].includes(o.status)) return Response.json({ error: "not_refundable" }, { status: 409, headers: H });
      if (!razorpayConfigured()) return Response.json({ error: "razorpay_not_configured" }, { status: 503, headers: H });
      const left = o.totalPaise - (await orders.refunded(o.id));
      if (left <= 0) return Response.json({ error: "not_refundable" }, { status: 409, headers: H });
      if ((await orders.addRefunded(o.id, left)) === null) return Response.json({ error: "not_refundable" }, { status: 409, headers: H }); // reserved first: a double click cannot pay out twice
      try { await refundPayment(ref, left, o.id); } catch (e) {
        await orders.addRefunded(o.id, -left).catch(() => {});
        console.error("refund failed:", e instanceof Error ? e.message : e);
        await report(e, { where: "admin.refund", extra: { order: o.id } });
        return Response.json({ error: "refund_failed", detail: e instanceof Error ? e.message : undefined }, { status: 502, headers: H });
      }
      if (["paid", "packed"].includes(o.status)) await orders.cancel(o.id).catch(() => false); // not yet shipped: the stock goes back on the shelf
      await orders.update(o.id, { status: "refunded" });
      await logAdmin(who.email, "refund", o.id, `₹${o.totalPaise / 100}`);
      after(async () => { const f = await orders.get(o.id); if (f) await sendRefunded(f); });
      return Response.json({ ok: true }, { headers: H });
    }
    if (act.data.action === "cancel_shipment") {
      if (!o.trackingRef || !delhiveryConfigured()) return Response.json({ error: "no_shipment" }, { status: 409, headers: H });
      try { await cancelShipment(o.trackingRef); await orders.update(o.id, { trackingRef: "" }); await logAdmin(who.email, "cancel shipment", o.id, o.trackingRef); } catch (e) { return Response.json({ error: "courier_failed", detail: e instanceof Error ? e.message : undefined }, { status: 502, headers: H }); }
      return Response.json({ ok: true }, { headers: H });
    }
    if (!delhiveryConfigured()) return Response.json({ error: "courier_not_configured" }, { status: 503, headers: H });
    if (o.trackingRef) return Response.json({ error: "already_shipped", awb: o.trackingRef }, { status: 409, headers: H });
    if (!["paid", "placed", "packed"].includes(o.status)) return Response.json({ error: "not_ready", status: o.status }, { status: 409, headers: H });
    const addr = await orders.address(o.id);
    if (!addr) return Response.json({ error: "no_address" }, { status: 409, headers: H });
    try {
      const { awb } = await createShipment(o, addr);
      await orders.update(o.id, { status: "packed", trackingRef: awb });
      await logAdmin(who.email, "ship", o.id, awb); // "Shipped" is set when the courier reports pickup
      return Response.json({ ok: true, awb }, { headers: H });
    } catch (e) {
      console.error("shipment failed:", e instanceof Error ? e.message : e);
      return Response.json({ error: "courier_failed", detail: e instanceof Error ? e.message : undefined }, { status: 502, headers: H });
    }
  }
  let p: ReturnType<typeof Patch.safeParse> | null = null;
  try { if (text.length < 2000) p = Patch.safeParse(JSON.parse(text)); } catch { /* invalid */ }
  if (!p?.success) return Response.json({ error: "invalid" }, { status: 422, headers: H });
  const { id, ...patch } = p.data;
  if (who.role !== "owner" && patch.status === "refunded") return Response.json({ error: "owner_only" }, { status: 403, headers: H });
  const before = patch.status ? await orders.get(id) : null;
  if (patch.status === "paid" && who.role !== "owner") return Response.json({ error: "owner_only" }, { status: 403, headers: H }); // only the owner can say money arrived
  if (patch.status === "cancelled" && before && before.method === "online" && ["paid", "packed"].includes(before.status) && (await orders.refunded(id)) < before.totalPaise) return Response.json({ error: "refund_first", detail: "This order is paid. Use Refund, which also puts the stock back." }, { status: 409, headers: H });
  const ok = await orders.update(id, patch);
  if (ok) await logAdmin(who.email, patch.codConfirmed !== undefined ? (patch.codConfirmed ? "cod confirmed" : "cod unconfirmed") : patch.note !== undefined ? "note" : patch.status ? "status" : "tracking", id, patch.status ?? patch.trackingRef ?? (patch.codConfirmed !== undefined ? "" : undefined) ?? (patch.note ? patch.note.slice(0, 120) : "cleared"));
  if (ok && before && patch.status && before.status !== patch.status) {
    const send = patch.status === "shipped" ? sendShipped : patch.status === "delivered" ? sendDelivered : patch.status === "cancelled" && before.status !== "awaiting_payment" ? sendCancelled : null;
    if (send) after(async () => { const o = await orders.get(id); if (o) await send(o); });
  }
  return Response.json({ ok }, { headers: H });
}
