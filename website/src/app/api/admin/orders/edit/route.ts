import { z } from "zod";
import { after } from "next/server";
import { requireAdmin, managerRefundLimit } from "../../../../../server/admin";
import { mayRefund } from "../../../../../server/permissions";
import { allow, tooMany } from "../../../../../server/ratelimit";
import { readJson } from "../../../../../server/admin-input";
import { refundOrder } from "../../../../../server/refunds";
import { hasAwb } from "../../../../../server/order-flow";
import { sendRefunded } from "../../../../../server/email";
import { logAdmin } from "../../../../../server/audit";
import { orders } from "../../../../../server/orders";
import { report } from "../../../../../server/errors";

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
  const who = await requireAdmin(req, "orders.manage");
  if (!who) return Response.json({ error: "forbidden" }, { status: 403, headers: H });
  if (!(await allow(req, "admin-order-edit", 60, 60))) return tooMany();
  const p = Body.safeParse(await readJson(req, 3000));
  if (!p.success) return Response.json({ error: "invalid", message: "Please check the fields." }, { status: 422, headers: H });
  let o;
  try { o = await orders.get(p.data.id); } catch (e) { await report(e, { where: "admin.edit.get" }); return Response.json({ error: "db_failed", message: "Could not reach the database. Try again in a minute." }, { status: 503, headers: H }); }
  if (!o) return Response.json({ error: "not_found", message: "That order was not found." }, { status: 404, headers: H });

  if (p.data.action === "address") {
    // Once a courier has an AWB the label is printed with the old address, so it must be cancelled first.
    if (o.trackingRef) return Response.json({ error: "already_shipped", message: hasAwb(o.trackingRef) ? "Cancel the shipment first, then edit the address." : "A shipment is being booked for this order. Wait a minute, then try again." }, { status: 409, headers: H });
    if (!["awaiting_payment", "placed", "paid", "packed"].includes(o.status)) return Response.json({ error: "not_editable", message: "This order can no longer be edited.", status: o.status }, { status: 409, headers: H });
    const before = await orders.address(o.id);
    try { if (!(await orders.setAddress(o.id, p.data.address))) return Response.json({ error: "not_found", message: "That order was not found." }, { status: 404, headers: H }); }
    catch (e) { await report(e, { where: "admin.edit.address" }); return Response.json({ error: "db_failed", message: "Could not save the address. Nothing was changed." }, { status: 503, headers: H }); }
    await logAdmin(who.email, "address edit", o.id, `${before ? `${before.line1}, ${before.pincode}` : "?"} -> ${p.data.address.line1}, ${p.data.address.pincode}`);
    return Response.json({ ok: true }, { headers: H });
  }

  // Part refunds follow the same rule as the Team setting: the owner any amount, a manager up to the limit, nobody else.
  // The limit applies to the order's running total, so four small refunds cannot add up to a full one.
  const refundedSoFar = await orders.refunded(o.id).catch(() => 0);
  if (!mayRefund(who.role, p.data.amountPaise + refundedSoFar, await managerRefundLimit())) return Response.json({ error: "over_refund_limit", message: "That is more than you are allowed to refund. Ask the owner." }, { status: 403, headers: H });
  const r = await refundOrder(o, p.data.amountPaise, who.email);
  if (r.status === 200) after(async () => { const f = await orders.get(o.id); if (f && r.body.full && !(await sendRefunded(f))) await logAdmin(who.email, "email not sent", o.id, "refund email to the customer failed or email is not set up"); });
  return Response.json(r.body, { status: r.status, headers: H });
}
