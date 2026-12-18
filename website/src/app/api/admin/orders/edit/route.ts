import { z } from "zod";
import { requireAdmin } from "../../../../../server/admin";
import { logAdmin } from "../../../../../server/audit";
import { orders } from "../../../../../server/orders";
import { report } from "../../../../../server/errors";
import { refundPayment, razorpayConfigured } from "../../../../../server/razorpay";

export const dynamic = "force-dynamic";
const H = { "cache-control": "no-store" };
const id = z.string().regex(/^22N-[0-9A-F]{8}$/);
const text = (n: number) => z.string().trim().min(1).max(n);
const Body = z.discriminatedUnion("action", [
  z.object({ id, action: z.literal("address"), address: z.object({ name: text(80), phone: z.string().trim().regex(/^[6-9]\d{9}$/), line1: text(120), line2: z.string().trim().max(120).default(""), city: text(60), state: text(40), pincode: z.string().trim().regex(/^[1-9]\d{5}$/) }).strict() }).strict(),
  z.object({ id, action: z.literal("partial_refund"), amountPaise: z.number().int().min(100).max(10_000_000) }).strict(),
]);

// Admin order edits: change the delivery address before the parcel is handed over, or refund part of an online payment.
export async function POST(req: Request) {
  const who = await requireAdmin(req);
  if (!who) return Response.json({ error: "forbidden" }, { status: 403, headers: H });
  const t = await req.text();
  let raw: unknown = null; try { if (t.length < 3000) raw = JSON.parse(t); } catch { /* invalid */ }
  const p = Body.safeParse(raw);
  if (!p.success) return Response.json({ error: "invalid" }, { status: 422, headers: H });
  const o = await orders.get(p.data.id);
  if (!o) return Response.json({ error: "not_found" }, { status: 404, headers: H });

  if (p.data.action === "address") {
    // Once a courier has an AWB the label is printed with the old address, so it must be cancelled first.
    if (o.trackingRef) return Response.json({ error: "already_shipped", detail: "Cancel the shipment first, then edit the address." }, { status: 409, headers: H });
    if (!["awaiting_payment", "placed", "paid", "packed"].includes(o.status)) return Response.json({ error: "not_editable", status: o.status }, { status: 409, headers: H });
    const before = await orders.address(o.id);
    await orders.setAddress(o.id, p.data.address);
    await logAdmin(who.email, "address edit", o.id, `${before ? `${before.line1}, ${before.pincode}` : "?"} -> ${p.data.address.line1}, ${p.data.address.pincode}`);
    return Response.json({ ok: true }, { headers: H });
  }

  const ref = await orders.paymentRef(o.id);
  if (o.method !== "online" || !ref?.startsWith("pay_") || !["paid", "packed", "shipped", "delivered", "cancelled"].includes(o.status)) return Response.json({ error: "not_refundable" }, { status: 409, headers: H });
  if (!razorpayConfigured()) return Response.json({ error: "razorpay_not_configured" }, { status: 503, headers: H });
  const left = o.totalPaise - (await orders.refunded(o.id));
  // Reserve the amount first (atomically, never above what was paid), so two clicks cannot refund the same money twice.
  if ((await orders.addRefunded(o.id, p.data.amountPaise)) === null) return Response.json({ error: "too_much", leftPaise: left }, { status: 409, headers: H });
  try { await refundPayment(ref, p.data.amountPaise, o.id); } catch (e) {
    await orders.addRefunded(o.id, -p.data.amountPaise).catch(() => {});
    console.error("partial refund failed:", e instanceof Error ? e.message : e);
    await report(e, { where: "admin.partial_refund", extra: { order: o.id } });
    return Response.json({ error: "refund_failed", detail: e instanceof Error ? e.message : undefined }, { status: 502, headers: H });
  }
  if (p.data.amountPaise === left) await orders.update(o.id, { status: "refunded" });
  await logAdmin(who.email, "partial refund", o.id, `₹${p.data.amountPaise / 100} of ₹${o.totalPaise / 100}`);
  return Response.json({ ok: true, leftPaise: left - p.data.amountPaise }, { headers: H });
}
