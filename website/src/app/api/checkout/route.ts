import { CheckoutBody } from "../../../server/checkout-schema";
import { priceCart } from "../../../server/pricing";
import { findCoupon, redeemCoupon, spendGift, restoreGift } from "../../../server/coupons";
import { otpConfigured, checkToken } from "../../../server/otp";
import { allow, tooMany } from "../../../server/ratelimit";
import { clearCart } from "../../../server/carts";
import { orders } from "../../../server/orders";
import { after } from "next/server";
import { sendOrderConfirmation, sendOwnerAlert } from "../../../server/email";
import { createPaymentLink, razorpayConfigured } from "../../../server/razorpay";

export const dynamic = "force-dynamic";
const json = (body: unknown, status = 200) => Response.json(body, { status, headers: { "cache-control": "no-store" } });

export async function POST(req: Request) {
  if (!(await allow(req, "checkout", 12, 600))) return tooMany();
  const text = await req.text();
  if (text.length > 20_000) return json({ error: "too_large" }, 413);
  let raw: unknown;
  try { raw = JSON.parse(text); } catch { return json({ error: "bad_json" }, 400); }
  const parsed = CheckoutBody.safeParse(raw);
  if (!parsed.success) return json({ error: "invalid", fields: parsed.error.issues.map((i) => i.path.join(".")) }, 422);
  const { items, idempotencyKey, coupon: couponIn, otp, ...rest } = parsed.data;
  let priced = await priceCart(items, rest.method, rest.pincode);
  if ("error" in priced) return json({ error: priced.error }, 422);
  let couponKind = "";
  if (couponIn) {
    const c = await findCoupon(couponIn, priced.subtotalPaise);
    if ("error" in c) return json({ error: "coupon_invalid" }, 422);
    const withCode = await priceCart(items, rest.method, rest.pincode, c);
    if ("error" in withCode) return json({ error: withCode.error }, 422);
    priced = withCode; couponKind = c.kind;
  }

  if (rest.method === "cod" && otpConfigured() && !checkToken(rest.phone, otp)) return json({ error: "phone_unverified" }, 403);
  // Fraud brakes: cash-on-delivery is where fake orders and returns-to-origin cost money, so cap it per phone and per address.
  if (rest.method === "cod" && !(await allow(req, "cod-phone", 3, 86400, rest.phone) && await allow(req, "cod-addr", 4, 86400, rest.line1 + rest.pincode))) return json({ error: "cod_limit" }, 429);
  if (rest.method === "online" && !razorpayConfigured()) return json({ error: "online_payments_unavailable" }, 503);

  // Give back stock held by unpaid online orders. A scheduler is only a backstop; this keeps stock honest without one.
  try { for (const id of await orders.stale(35)) await orders.cancel(id); } catch { /* never block a checkout on cleanup */ }
  // A gift card is spent before the order exists, so two checkouts cannot use the same balance. It is given back if the order fails or this is a replay.
  const gift = priced.couponCode && couponKind === "gift" ? priced.couponCode : null;
  if (gift) {
    const taken = await spendGift(gift, priced.discountPaise).catch(() => 0);
    if (taken < priced.discountPaise) { if (taken > 0) await restoreGift(gift, taken).catch(() => {}); return json({ error: "coupon_invalid" }, 422); }
  }
  const created = await orders.create(idempotencyKey, { status: rest.method === "online" ? "awaiting_payment" : "placed", input: rest, priced });
  if (gift && ("error" in created || created.replay)) await restoreGift(gift, priced.discountPaise).catch(() => {});
  if ("error" in created) return json({ error: "out_of_stock", lineKey: created.lineKey }, 409);
  if (priced.couponCode && !gift && !created.replay) await redeemCoupon(priced.couponCode).catch(() => false);
  after(async () => { await clearCart(rest.email).catch(() => {}); });
  const body = { orderId: created.id, totalPaise: priced.totalPaise, shippingPaise: priced.shippingPaise, codFeePaise: priced.codFeePaise, subtotalPaise: priced.subtotalPaise, discountPaise: priced.discountPaise, lines: priced.lines.map((l) => ({ name: l.name, qty: l.qty, linePaise: l.linePaise })) };

  if (rest.method === "online") {
    try {
      const link = await createPaymentLink({ orderId: created.id, amountPaise: priced.totalPaise, name: rest.name, email: rest.email, phone: rest.phone });
      await orders.setPaymentRef(created.id, link.id);
      return json({ ...body, redirectUrl: link.url }, 201);
    } catch (err) {
      console.error("payment link failed:", err instanceof Error ? err.message : err);
      await orders.cancel(created.id); // give the stock back
      return json({ error: "payment_unavailable", detail: err instanceof Error ? err.message : undefined }, 502);
    }
  }
  // Cash on delivery is final now. (Online orders are emailed once the payment webhook confirms them.)
  if (!created.replay) after(async () => { const o = await orders.get(created.id); if (o) await Promise.all([sendOrderConfirmation(o), sendOwnerAlert(o)]); });
  return json(body, 201);
}
