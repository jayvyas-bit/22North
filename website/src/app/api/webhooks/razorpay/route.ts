import { after } from "next/server";
import { sendOrderConfirmation, sendOwnerAlert } from "../../../../server/email";
import { report } from "../../../../server/errors";
import { orders } from "../../../../server/orders";
import { verifySignature, refundPayment, razorpayConfigured } from "../../../../server/razorpay";

export const dynamic = "force-dynamic";

// Razorpay -> us. The browser redirect is never proof of payment; only this signed event is.
export async function POST(req: Request) {
  const raw = await req.text(); // raw body: the signature is over these exact bytes
  if (!(await verifySignature(raw, req.headers.get("x-razorpay-signature"), process.env.RAZORPAY_WEBHOOK_SECRET ?? ""))) return new Response("bad signature", { status: 400 });
  let ev: any;
  try { ev = JSON.parse(raw); } catch { return new Response("bad json", { status: 400 }); }
  const eventId = req.headers.get("x-razorpay-event-id");
  if (!eventId) return new Response("no event id", { status: 400 });

  // Two shapes of "paid": the popup checkout sends order.paid (the order's receipt is our order id); older orders paid through a hosted link send payment_link.paid.
  const link = ev.event === "payment_link.paid" ? ev.payload?.payment_link?.entity : null;
  const rzpOrder = ev.event === "order.paid" ? ev.payload?.order?.entity : null;
  if (link || rzpOrder) {
    const pay = ev.payload?.payment?.entity;
    const orderId: string = String((link ? link.reference_id : rzpOrder.receipt) ?? "");
    const amountPaid: number = link ? link.amount_paid : rzpOrder.amount_paid;
    const order = orderId ? await orders.get(orderId) : null;
    if (!order) { await report(new Error("webhook for unknown order"), { where: "webhook.razorpay", extra: { orderId, eventId } }); return new Response("ok"); }
    // Amount must match what we priced; otherwise nothing is marked paid and the owner is told.
    if (amountPaid !== order.totalPaise) { await report(new Error("webhook amount mismatch"), { where: "webhook.razorpay", extra: { orderId, paid: amountPaid, expected: order.totalPaise } }); return new Response("ok"); }
    const payId: string = pay?.id ?? (link ?? rzpOrder).id;
    const result = await orders.markPaid(eventId, ev.event, orderId, payId); // throws on a database problem: we answer 500 and Razorpay retries
    if (result === "paid" || result === "late_paid") {
      after(async () => { const o = await orders.get(orderId); if (o) await Promise.all([sendOrderConfirmation(o), sendOwnerAlert(o)]); });
    } else if (result === "late_refund") {
      // Paid after the order expired and the stock is gone: give the money back automatically and tell the owner.
      await report(new Error("late payment on expired order, refunding"), { where: "webhook.razorpay", extra: { orderId } });
      if (payId.startsWith("pay_") && razorpayConfigured() && (await orders.addRefunded(orderId, order.totalPaise)) !== null) {
        try { await refundPayment(payId, order.totalPaise, orderId); } catch (e) { await orders.addRefunded(orderId, -order.totalPaise).catch(() => {}); await report(e, { where: "webhook.late_refund_failed", extra: { orderId } }); return new Response("refund failed", { status: 500 }); }
      }
    } else if (result === "already_paid") {
      // A second, different payment for an order that is already paid: the customer was charged twice. Give the extra one back.
      const kept = await orders.paymentRef(orderId).catch(() => null);
      if (payId.startsWith("pay_") && kept && kept !== payId) {
        await report(new Error("second payment on a paid order, refunding it"), { where: "webhook.double_payment", extra: { orderId, payId, kept } });
        if (razorpayConfigured()) { try { await refundPayment(payId, amountPaid, orderId, `dup-${payId}`); } catch (e) { await report(e, { where: "webhook.double_payment_refund_failed", extra: { orderId, payId } }); return new Response("refund failed", { status: 500 }); } }
      }
    } else if (result === "unknown_order") await report(new Error("webhook for unknown order"), { where: "webhook.razorpay", extra: { orderId } });
  }
  return new Response("ok");
}
