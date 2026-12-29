import { attributeOrder } from "../../../server/email-metrics";
import { CheckoutBody } from "../../../server/checkout-schema";
import { priceCart } from "../../../server/pricing";
import { findCoupon } from "../../../server/coupons";
import { otpConfigured, checkToken } from "../../../server/otp";
import { allow, tooMany } from "../../../server/ratelimit";
import { checkCod } from "../../../server/cod-risk";
import { clearCart } from "../../../server/carts";
import { signedInEmail, starBalance, spendStars, attachStars, restoreStars } from "../../../server/stars";
import { orders } from "../../../server/orders";
import { after } from "next/server";
import { sendOrderConfirmation, sendOwnerAlert } from "../../../server/email";
import { addressKey } from "../../../server/address-key";
import { alertLowStock } from "../../../server/lowstock";
import { report } from "../../../server/errors";
import { createRazorpayOrder, existingPaymentLinkUrl, existingRazorpayOrder, razorpayConfigured, razorpayKeyId, PAY_WINDOW_SEC } from "../../../server/razorpay";

export const dynamic = "force-dynamic";
const json = (body: unknown, status = 200) => Response.json(body, { status, headers: { "cache-control": "no-store" } });

export async function POST(req: Request) {
  if (!(await allow(req, "checkout", 12, 600))) return tooMany();
  if (Number(req.headers.get("content-length") ?? 0) > 20_000) return json({ error: "too_large" }, 413); // refuse before reading a huge body
  const text = await req.text();
  if (text.length > 20_000) return json({ error: "too_large" }, 413);
  let raw: unknown;
  try { raw = JSON.parse(text); } catch { return json({ error: "bad_json" }, 400); }
  const parsed = CheckoutBody.safeParse(raw);
  if (!parsed.success) return json({ error: "invalid", fields: parsed.error.issues.map((i) => i.path.join(".")) }, 422);
  const { items, idempotencyKey, coupon: couponIn, otp, stars, src: srcIn, ...rest } = parsed.data;
  let priced = await priceCart(items, rest.method, rest.pincode, undefined, { prepaid: true }); // the online-payment saving applies here only
  if ("error" in priced) return json({ error: priced.error }, 422);
  let couponKind = "";
  if (couponIn) {
    const c = await findCoupon(couponIn, priced.subtotalPaise, { email: rest.email });
    if ("error" in c) return json({ error: "coupon_invalid" }, 422);
    const withCode = await priceCart(items, rest.method, rest.pincode, c);
    if ("error" in withCode) return json({ error: withCode.error }, 422);
    if (!withCode.couponCode && c.kind !== "gift") return json({ error: "coupon_invalid" }, 422); // nothing in the bag qualifies for this code
    priced = withCode; couponKind = c.kind;
  }

  // North Rituals: only the signed-in owner of the email can spend them, and not together with a code.
  let starsUsed = 0;
  if (stars) {
    if (couponIn) return json({ error: "stars_with_code" }, 422);
    const who = await signedInEmail(req);
    if (!who || who !== rest.email) return json({ error: "stars_sign_in" }, 401);
    const bal = await starBalance(who);
    if (bal <= 0) return json({ error: "stars_none" }, 409);
    const withStars = await priceCart(items, rest.method, rest.pincode, { code: "NORTH-STARS", kind: "gift", value: bal, minSubtotalPaise: 0 });
    if ("error" in withStars) return json({ error: withStars.error }, 422);
    starsUsed = withStars.discountPaise;
    priced = { ...withStars, couponCode: undefined }; // the stars are the discount; they are not a coupon code
  }
  // Owner's COD rules (blocked customers or pincodes, repeat failed deliveries, value cap). They can still pay online. The checkout page shows the message for "cod_unavailable".
  if (rest.method === "cod") { const d = await checkCod({ phone: rest.phone, email: rest.email, pincode: rest.pincode, totalPaise: priced.totalPaise, goodsPaise: priced.subtotalPaise - priced.discountPaise }); if (!d.ok) return json({ error: "cod_unavailable", reason: d.reason }, 422); }
  if (rest.method === "cod" && otpConfigured() && !checkToken(rest.phone, otp)) return json({ error: "phone_unverified" }, 403);
  // Fraud brakes: cash-on-delivery is where fake orders and returns-to-origin cost money, so cap it per phone and per address.
  // A double click or retry repeats the same idempotency key: it returns the same order, so it must not use up the day's allowance.
  if (rest.method === "cod" && !(await orders.hasKey(idempotencyKey)) && !(await allow(req, "cod-phone", 3, 86400, rest.phone) && await allow(req, "cod-addr", 4, 86400, addressKey(rest.line1, rest.pincode)))) return json({ error: "cod_limit" }, 429);
  if (rest.method === "online" && !razorpayConfigured()) return json({ error: "online_payments_unavailable" }, 503);
  // One address cannot be used to send a stranger endless order and payment emails: a handful of orders per email a day. A retry with the same key is free.
  if (!(await orders.hasKey(idempotencyKey)) && !(await allow(req, "order-email", 6, 86400, rest.email))) return tooMany();
  // Unpaid online orders hold stock for 30 minutes, so one phone may only start a handful a day (a retry with the same key is free).
  if (rest.method === "online" && !(await orders.hasKey(idempotencyKey)) && !(await allow(req, "online-phone", 6, 86400, rest.phone))) return tooMany();

  // Give back stock held by unpaid online orders. A scheduler is only a backstop; this keeps stock honest without one.
  try { await Promise.all((await orders.stale(35)).slice(0, 10).map((id) => orders.cancel(id))); } catch { /* never block a checkout on cleanup */ }
  // Stock, coupon use and gift-card balance are all taken inside one database step: if any part fails, none of it sticks.
  // A retry of an order that already exists (same key) never spends or gives back Rituals: they belong to the first request.
  if (starsUsed > 0 && (await orders.hasKey(idempotencyKey))) starsUsed = 0;
  if (starsUsed > 0) {
    const took = await spendStars(rest.email, starsUsed, idempotencyKey);
    if (took < 0) return json({ error: "stars_changed" }, 409); // this key already carries a different spend: leave it alone
    if (took < starsUsed) { await restoreStars({ key: idempotencyKey }); return json({ error: "stars_changed" }, 409); }
  }
  let created;
  try { created = await orders.create(idempotencyKey, { status: rest.method === "online" ? "awaiting_payment" : "placed", input: rest, priced, couponKind }); }
  catch (err) { if (starsUsed > 0) await restoreStars({ key: idempotencyKey }).catch(() => {}); await report(err, { where: "checkout.create" }); return json({ error: "order_failed" }, 500); }
  if ("error" in created && starsUsed > 0) await restoreStars({ key: idempotencyKey }).catch(() => {});
  if ("error" in created) return created.error === "out_of_stock" ? json({ error: "out_of_stock", lineKey: created.lineKey }, 409) : json({ error: "coupon_invalid" }, 422);
  if (starsUsed > 0) await attachStars(idempotencyKey, created.id).catch(() => {});
  after(async () => { await clearCart(rest.email).catch(() => {}); });
  if (!created.replay && srcIn) { const src = srcIn; after(async () => { await attributeOrder(created.id, src); }); }
  // A repeated request (double click, retry) returns the order as it was first priced, never the new request's numbers.
  const total = created.totalPaise;
  const body = { orderId: created.id, totalPaise: total, shippingPaise: priced.shippingPaise, codFeePaise: priced.codFeePaise, subtotalPaise: priced.subtotalPaise, discountPaise: priced.discountPaise, lines: priced.lines.map((l) => ({ name: l.name, qty: l.qty, linePaise: l.linePaise })) };

  if (rest.method === "online") {
    if (created.replay && created.status !== "awaiting_payment") return json({ ...body, replay: true }, 200); // already paid or closed: nothing to pay
    try {
      const pay = (id: string) => ({ razorpay: { keyId: razorpayKeyId(), orderId: id, amountPaise: total, timeoutSec: PAY_WINDOW_SEC } });
      if (created.replay) {
        const ref = await orders.paymentRef(created.id);
        if (ref?.startsWith("order_") && (await existingRazorpayOrder(ref, total))) return json({ ...body, ...pay(ref) }, 200);
        const url = ref?.startsWith("plink_") ? await existingPaymentLinkUrl(ref) : null; // an order made before the popup checkout
        if (url) return json({ ...body, redirectUrl: url }, 200);
      }
      const rzp = await createRazorpayOrder({ orderId: created.id, amountPaise: total });
      await orders.setPaymentRef(created.id, rzp.id);
      return json({ ...body, ...pay(rzp.id) }, 201);
    } catch (err) {
      console.error("payment order failed:", err instanceof Error ? err.message : err);
      await report(err, { where: "checkout.payment_order", extra: { order: created.id } });
      if (!created.replay) await orders.cancel(created.id).catch(() => false); // give the stock back
      return json({ error: "payment_unavailable" }, 502);
    }
  }
  // Cash on delivery is final now. (Online orders are emailed once the payment webhook confirms them.)
  if (!created.replay) after(async () => { const o = await orders.get(created.id); if (o) await Promise.all([sendOrderConfirmation(o), sendOwnerAlert(o), alertLowStock(o.id)]); });
  return json(body, 201);
}
