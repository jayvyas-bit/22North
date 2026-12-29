import { after } from "next/server";
import { z } from "zod";
import { allow, tooMany } from "../../../../server/ratelimit";
import { orders } from "../../../../server/orders";
import { sendOrderConfirmation, sendOwnerAlert } from "../../../../server/email";
import { report } from "../../../../server/errors";
import { verifyCheckoutSignature } from "../../../../server/razorpay";

export const dynamic = "force-dynamic";
const json = (body: unknown, status = 200) => Response.json(body, { status, headers: { "cache-control": "no-store" } });

const Body = z.object({
  orderId: z.string().regex(/^22N-[0-9A-F]{8}$/),
  razorpay_order_id: z.string().regex(/^order_[A-Za-z0-9]{8,40}$/),
  razorpay_payment_id: z.string().regex(/^pay_[A-Za-z0-9]{8,40}$/),
  razorpay_signature: z.string().regex(/^[0-9a-f]{64}$/),
});

// The popup's success receipt, checked here so the buyer does not have to wait for the webhook.
// Only a signature made with our key secret passes. Anything unusual (late payment, second payment) is left to the webhook, which still runs and handles refunds.
export async function POST(req: Request) {
  if (!(await allow(req, "checkout-confirm", 20, 600))) return tooMany();
  const text = await req.text();
  if (text.length > 2_000) return json({ error: "too_large" }, 413);
  let raw: unknown;
  try { raw = JSON.parse(text); } catch { return json({ error: "bad_json" }, 400); }
  const p = Body.safeParse(raw);
  if (!p.success) return json({ error: "invalid" }, 422);
  const { orderId, razorpay_order_id: rzpOrder, razorpay_payment_id: payId, razorpay_signature: sig } = p.data;

  const order = await orders.get(orderId);
  if (!order) return json({ error: "unknown_order" }, 404);
  // The receipt must be for the Razorpay order we made for THIS order, not another one the buyer paid for.
  const ref = await orders.paymentRef(orderId);
  if (ref !== rzpOrder && ref !== payId) return json({ error: "mismatch" }, 422); // (after the first confirm the ref becomes the payment id, so a replay still passes)
  if (!(await verifyCheckoutSignature(rzpOrder, payId, sig))) return json({ error: "bad_signature" }, 400);

  let result: Awaited<ReturnType<typeof orders.markPaid>>;
  try { result = await orders.markPaid(`confirm:${payId}`, "checkout.confirm", orderId, payId); }
  catch (e) { await report(e, { where: "checkout.confirm", extra: { orderId } }); return json({ status: "pending" }); } // the webhook will still confirm it
  if (result === "paid" || result === "late_paid") {
    after(async () => { const o = await orders.get(orderId); if (o) await Promise.all([sendOrderConfirmation(o), sendOwnerAlert(o)]); });
  }
  const paid = result === "paid" || result === "late_paid" || result === "already_paid" || result === "duplicate";
  return json({ status: paid ? "paid" : "pending" });
}
