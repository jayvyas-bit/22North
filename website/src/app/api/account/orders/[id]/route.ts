import { z } from "zod";
import { after } from "next/server";
import { allow, tooMany } from "../../../../../server/ratelimit";
import { orders } from "../../../../../server/orders";
import { signedInEmail } from "../../../../../server/stars";
import { sendCancelled, sendRefunded } from "../../../../../server/email";
import { hasAwb } from "../../../../../server/order-flow";
import { logAdmin } from "../../../../../server/audit";
import { report } from "../../../../../server/errors";
import { refundOrder } from "../../../../../server/refunds";
import { CheckoutBody } from "../../../../../server/checkout-schema";

export const dynamic = "force-dynamic";
const H = { "cache-control": "no-store" };
const Addr = CheckoutBody.pick({ name: true, phone: true, line1: true, line2: true, city: true, state: true, pincode: true }).strict();
const Body = z.discriminatedUnion("action", [z.object({ action: z.enum(["confirm", "cancel"]) }).strict(), z.object({ action: z.literal("address"), address: Addr }).strict()]);
const fail = (status: number, error: string) => Response.json({ error }, { status, headers: H });

// A customer's own order, before it ships: change its address, and for cash on delivery also confirm or cancel it. Nothing else.
// Cash on delivery: no money has moved, so a cancel is just a cancel. Paid online (not yet packed): the whole payment goes back through the same refund path the shop uses.
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  if (!(await allow(req, "account-order", 20, 600))) return tooMany();
  const { id } = await ctx.params;
  if (!/^22N-[0-9A-F]{8}$/.test(id)) return fail(404, "not_found");
  const email = await signedInEmail(req);
  if (!email) return fail(401, "unauthorized");
  const p = Body.safeParse(await req.json().catch(() => null));
  if (!p.success) return fail(422, "invalid");
  const o = await orders.get(id).catch(() => null);
  if (!o || o.email.toLowerCase() !== email) return fail(404, "not_found"); // someone else's order looks the same as none
  if (o.method !== "cod" && p.data.action === "confirm") return fail(409, "not_cod");
  if (o.method !== "cod" && p.data.action === "cancel" && o.status !== "paid") return fail(409, "too_late"); // only a payment that was taken can be refunded
  if (!["placed", "paid"].includes(o.status) || hasAwb(o.trackingRef) || o.trackingRef) return fail(409, "too_late"); // packed, booked with a courier or moved on
  try {
    if (p.data.action === "address") {
      // Still unpacked: the courier has not been told where to go yet, so the address can change safely.
      if (!(await orders.setAddress(id, p.data.address))) return fail(409, "changed");
      await logAdmin(email, "address changed by customer", id, "");
      return Response.json({ ok: true }, { headers: H });
    }
    if (p.data.action === "confirm") {
      if (o.codConfirmed) return Response.json({ ok: true }, { headers: H });
      if (!(await orders.update(id, { codConfirmed: true, from: o.status }))) return fail(409, "changed");
      await logAdmin(email, "cod confirmed by customer", id, "");
      return Response.json({ ok: true }, { headers: H });
    }
    if (o.method === "online") {
      const now = await orders.get(id).catch(() => null); // look once more: if the shop started booking a courier meanwhile, leave the order alone
      if (!now || now.status !== "paid" || now.trackingRef) return fail(409, "too_late");
      const r = await refundOrder(o, o.totalPaise, email); // reserves, asks Razorpay, then cancels (stock back) and marks refunded
      if (r.status !== 200) { await logAdmin(email, "customer cancel refused", id, String(r.body.error ?? r.status)); const code = r.body.error === "refund_unconfirmed" ? "refund_pending" : r.status === 409 ? "too_late" : "refund_failed"; // pending: Razorpay did not answer, the amount is held and the shop checks it
      return Response.json({ error: code }, { status: code === "too_late" ? 409 : code === "refund_pending" ? 202 : 502, headers: H }); }
      await logAdmin(email, "cancelled by customer (refunded)", id, `₹${o.totalPaise / 100}`);
      after(async () => { const x = await orders.get(id); if (x) await sendRefunded(x, "asked").catch(() => {}); });
      return Response.json({ ok: true, refunded: true }, { headers: H });
    }
    if (!(await orders.update(id, { status: "cancelled", from: o.status }))) return fail(409, "changed");
  } catch (e) { await report(e, { where: "account.order." + p.data.action, extra: { order: id } }); return fail(503, "db_failed"); }
  await logAdmin(email, "cancelled by customer", id, `${o.status} to cancelled`);
  after(async () => { const x = await orders.get(id); if (x) await sendCancelled(x, "asked"); });
  return Response.json({ ok: true }, { headers: H });
}

// The delivery address of the customer's own order, for the edit form. Never listed with the orders.
export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  if (!(await allow(req, "account-order", 60, 600))) return tooMany();
  const { id } = await ctx.params;
  if (!/^22N-[0-9A-F]{8}$/.test(id)) return fail(404, "not_found");
  const email = await signedInEmail(req);
  if (!email) return fail(401, "unauthorized");
  const o = await orders.get(id).catch(() => null);
  if (!o || o.email.toLowerCase() !== email) return fail(404, "not_found");
  return Response.json({ address: await orders.address(id).catch(() => null) }, { headers: H });
}
