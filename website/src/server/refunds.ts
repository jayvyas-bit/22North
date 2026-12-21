import "server-only";
import { orders, type OrderView } from "./orders";
import { logAdmin } from "./audit";
import { report } from "./errors";
import { refundPayment, razorpayConfigured } from "./razorpay";
import { isUnknown } from "./http";
import { refundRoom } from "./order-flow";
import { clawbackStars, restoreStars } from "./stars";

export type RefundResult = { status: number; body: Record<string, unknown> };
const say = (status: number, error: string, message: string, extra: Record<string, unknown> = {}): RefundResult => ({ status, body: { error, message, ...extra } });

/**
 * The one place money goes back to a customer (full or part). Order of events, chosen so nothing can be paid twice or lost silently:
 *  1. reserve the amount in the database (atomic, never above paid minus refunded)  2. ask Razorpay  3. record the outcome.
 * If Razorpay definitely said no, the reservation is released. If Razorpay did not answer, the reservation is KEPT (the money may have gone out)
 * and the activity log says so, so the owner checks Razorpay instead of clicking again.
 */
export async function refundOrder(o: OrderView, amountPaise: number, by: string): Promise<RefundResult> {
  const ref = await orders.paymentRef(o.id);
  if (o.method !== "online" || !ref?.startsWith("pay_") || !["paid", "packed", "shipped", "delivered", "cancelled"].includes(o.status)) return say(409, "not_refundable", "This payment cannot be refunded here. Only online payments taken through Razorpay can.");
  if (!razorpayConfigured()) return say(503, "razorpay_not_configured", "Razorpay is not set up on the server, so the refund was not sent. Add the Razorpay keys in Vercel and try again.");
  const before = await orders.refunded(o.id), left = refundRoom(o.totalPaise, before);
  if (left <= 0) return say(409, "not_refundable", "This order is already fully refunded.");
  if (amountPaise > left) return say(409, "too_much", `You can refund at most ${left / 100} rupees more on this order.`, { leftPaise: left });
  let reserved: number | null;
  try { reserved = await orders.addRefunded(o.id, amountPaise); } catch (e) { await report(e, { where: "refund.reserve", extra: { order: o.id } }); return say(503, "db_failed", "Could not reach the database, so nothing was refunded. Try again in a minute."); }
  if (reserved === null) return say(409, "too_much", "Someone else just refunded part of this order. Reload and check the amount left.", { leftPaise: refundRoom(o.totalPaise, await orders.refunded(o.id).catch(() => before)) });
  try { await refundPayment(ref, amountPaise, o.id, `${o.id}-${before}-${amountPaise}`); }
  catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    await report(e, { where: "admin.refund", extra: { order: o.id, amountPaise } });
    if (isUnknown(e)) {
      await logAdmin(by, "REFUND UNCONFIRMED", o.id, `₹${amountPaise / 100} asked of Razorpay, no answer (${msg}). Amount is held. Check Razorpay before retrying.`);
      return say(504, "refund_unconfirmed", "Razorpay did not answer, so we do not know if the refund went through. The amount is held so it cannot be paid twice. Check this payment in your Razorpay dashboard before doing anything else.");
    }
    let released = true;
    try { await orders.addRefunded(o.id, -amountPaise); } catch { released = false; }
    if (!released) await logAdmin(by, "REFUND RESERVATION STUCK", o.id, `₹${amountPaise / 100}: Razorpay refused and the held amount could not be released. Refunded total on the order is too high by this amount.`);
    return say(502, "refund_failed", `Razorpay refused the refund: ${msg.replace(/^razorpay \d+: /, "")}`, { detail: msg });
  }
  // Money is out. From here nothing may fail silently.
  const full = reserved >= o.totalPaise;
  try {
    if (full) {
      if (["paid", "packed"].includes(o.status)) await orders.cancel(o.id).catch(() => false); // not yet shipped: the stock goes back on the shelf
      await orders.update(o.id, { status: "refunded", from: ["paid", "packed", "shipped", "delivered", "cancelled"] });
    }
  } catch (e) {
    await report(e, { where: "refund.after", extra: { order: o.id } });
    await logAdmin(by, "REFUND SENT, ORDER NOT UPDATED", o.id, `₹${amountPaise / 100} refunded at Razorpay but the order status/stock was not updated. Set it to Refunded by hand.`);
    return { status: 200, body: { ok: true, warning: "The money was refunded, but the order could not be updated. Set its status to Refunded by hand.", leftPaise: refundRoom(o.totalPaise, reserved) } };
  }
  if (full) await restoreStars({ orderId: o.id }).catch((e) => report(e, { where: "refund.restore_stars", extra: { order: o.id } })); // Rituals spent on a fully refunded order go back (a shipped or delivered one never passed through cancel)
  if (full) await clawbackStars(o.id).catch((e) => report(e, { where: "refund.clawback", extra: { order: o.id } })); // Rituals earned on this order are taken back
  await logAdmin(by, full ? "refund" : "partial refund", o.id, full ? `₹${amountPaise / 100}` : `₹${amountPaise / 100} of ₹${o.totalPaise / 100}`);
  return { status: 200, body: { ok: true, full, leftPaise: refundRoom(o.totalPaise, reserved) } };
}
