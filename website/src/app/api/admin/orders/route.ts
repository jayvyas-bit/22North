import { z } from "zod";
import { requireAdmin } from "../../../../server/admin";
import { logAdmin } from "../../../../server/audit";
import { after } from "next/server";
import { sendShipped, sendDelivered, sendCancelled, sendRefunded } from "../../../../server/email";
import { report } from "../../../../server/errors";
import { orders } from "../../../../server/orders";
import { refundPayment, razorpayConfigured } from "../../../../server/razorpay";
import { createShipment, cancelShipment, shadowfaxConfigured } from "../../../../server/shadowfax";

export const dynamic = "force-dynamic";
const H = { "cache-control": "no-store" };
const Act = z.object({ id: z.string().regex(/^22N-[0-9A-F]{8}$/), action: z.enum(["ship", "cancel_shipment", "refund"]) }).strict();
const Patch = z.object({ id: z.string().regex(/^22N-[0-9A-F]{8}$/), status: z.enum(["placed", "paid", "packed", "shipped", "delivered", "cancelled", "refunded"]).optional(), trackingRef: z.string().max(80).optional(), note: z.string().max(2000).optional() }).strict();

export async function GET(req: Request) {
  const who = await requireAdmin(req, "staff");
  if (!who) return Response.json({ error: "forbidden" }, { status: 403, headers: H });
  const id = new URL(req.url).searchParams.get("address");
  if (id && /^22N-[0-9A-F]{8}$/.test(id)) return Response.json({ address: await orders.address(id) }, { headers: H });
  return Response.json({ email: who.email, role: who.role, orders: await orders.list(500) }, { headers: H });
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
      if (!o.trackingRef || !shadowfaxConfigured()) return Response.json({ error: "no_shipment" }, { status: 409, headers: H });
      try { await cancelShipment(o.trackingRef); await orders.update(o.id, { trackingRef: "" }); await logAdmin(who.email, "cancel shipment", o.id, o.trackingRef); } catch (e) { return Response.json({ error: "courier_failed", detail: e instanceof Error ? e.message : undefined }, { status: 502, headers: H }); }
      return Response.json({ ok: true }, { headers: H });
    }
    if (!shadowfaxConfigured()) return Response.json({ error: "courier_not_configured" }, { status: 503, headers: H });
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
  if (ok) await logAdmin(who.email, patch.note !== undefined ? "note" : patch.status ? "status" : "tracking", id, patch.status ?? patch.trackingRef ?? (patch.note ? patch.note.slice(0, 120) : "cleared"));
  if (ok && before && patch.status && before.status !== patch.status) {
    const send = patch.status === "shipped" ? sendShipped : patch.status === "delivered" ? sendDelivered : patch.status === "cancelled" && before.status !== "awaiting_payment" ? sendCancelled : null;
    if (send) after(async () => { const o = await orders.get(id); if (o) await send(o); });
  }
  return Response.json({ ok }, { headers: H });
}
