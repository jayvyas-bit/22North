import "server-only";
import { ExternalError, fetchT } from "./http";

export const razorpayConfigured = () => !!(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET);

const basic = () => "Basic " + btoa(`${process.env.RAZORPAY_KEY_ID}:${process.env.RAZORPAY_KEY_SECRET}`);
// Public half of the key pair: Razorpay's popup needs it in the browser. The secret never leaves the server.
export const razorpayKeyId = () => process.env.RAZORPAY_KEY_ID ?? "";
// How long the popup lets the buyer pay; matches the 30 minute stock hold. A payment that lands later is refunded by the webhook.
export const PAY_WINDOW_SEC = 30 * 60;

// Standard Checkout: we make a Razorpay Order for the exact amount we priced, and the browser opens Razorpay's popup on our own page.
// Card data goes to Razorpay's iframe, never to this site. The signed webhook (not the browser) is what marks the order paid.
export async function createRazorpayOrder(o: { orderId: string; amountPaise: number }): Promise<{ id: string }> {
  const res = await fetchT("https://api.razorpay.com/v1/orders", {
    method: "POST",
    headers: { authorization: basic(), "content-type": "application/json" },
    body: JSON.stringify({ amount: o.amountPaise, currency: "INR", receipt: o.orderId, notes: { order: o.orderId } }),
  }, 15_000, "Razorpay");
  if (!res.ok) {
    // Keep Razorpay's own reason (it carries no secrets) so a failure can be diagnosed from logs and the response.
    const e: any = await res.json().catch(() => ({}));
    throw new ExternalError(`razorpay ${res.status}: ${e?.error?.description ?? "no detail"}`, "definite");
  }
  const j: any = await res.json();
  if (typeof j?.id !== "string" || !j.id.startsWith("order_")) throw new ExternalError("razorpay: no order id in the response", "definite");
  return { id: j.id };
}

// An order we already made, if it can still be paid for this amount. Lets a retry reuse it instead of making a second one.
export async function existingRazorpayOrder(ref: string, amountPaise: number): Promise<string | null> {
  if (!ref.startsWith("order_")) return null;
  let res: Response;
  try { res = await fetchT(`https://api.razorpay.com/v1/orders/${encodeURIComponent(ref)}`, { headers: { authorization: basic() } }, 8_000, "Razorpay"); } catch { return null; }
  if (!res.ok) return null;
  const j: any = await res.json().catch(() => ({}));
  return (j.status === "created" || j.status === "attempted") && j.amount === amountPaise && j.currency === "INR" ? ref : null;
}

// Orders made before the switch to Standard Checkout still have a hosted Payment Link: reuse it if it can still be paid.
export async function existingPaymentLinkUrl(linkId: string): Promise<string | null> {
  if (!linkId.startsWith("plink_")) return null;
  const auth = "Basic " + btoa(`${process.env.RAZORPAY_KEY_ID}:${process.env.RAZORPAY_KEY_SECRET}`);
  let res: Response;
  try { res = await fetchT(`https://api.razorpay.com/v1/payment_links/${encodeURIComponent(linkId)}`, { headers: { authorization: auth } }, 8_000, "Razorpay"); } catch { return null; }
  if (!res.ok) return null;
  const j: any = await res.json().catch(() => ({}));
  return j.status === "created" && typeof j.short_url === "string" ? j.short_url : null;
}

// Full refund of a captured payment back to the buyer's original method. Razorpay needs the pay_ id, not the payment-link id.
// `idemKey` is sent as Razorpay's refund idempotency header, so a retry of the same refund cannot pay out twice.
// Throws ExternalError: kind "definite" when Razorpay refused, "unknown" when it did not answer (the refund may still have happened).
export async function refundPayment(paymentId: string, amountPaise: number, orderId: string, idemKey?: string): Promise<{ id: string }> {
  const auth = "Basic " + btoa(`${process.env.RAZORPAY_KEY_ID}:${process.env.RAZORPAY_KEY_SECRET}`);
  const res = await fetchT(`https://api.razorpay.com/v1/payments/${encodeURIComponent(paymentId)}/refund`, {
    method: "POST", headers: { authorization: auth, "content-type": "application/json", ...(idemKey ? { "X-Refund-Idempotency": idemKey.slice(0, 80) } : {}) },
    body: JSON.stringify({ amount: amountPaise, speed: "normal", receipt: orderId, notes: { order: orderId } }),
  }, 20_000, "Razorpay");
  const j: any = await res.json().catch(() => ({}));
  // 5xx can mean "got it, then failed": not safe to assume nothing was refunded.
  if (!res.ok) throw new ExternalError(`razorpay ${res.status}: ${j?.error?.description ?? "no detail"}`, res.status >= 500 ? "unknown" : "definite");
  return { id: j.id };
}

// The popup hands the browser a signed receipt: HMAC-SHA256 of "<razorpay order id>|<payment id>" under our key SECRET (not the webhook secret).
// Only Razorpay can produce it, so a valid one proves that payment succeeded without waiting for the webhook.
export const verifyCheckoutSignature = (rzpOrderId: string, paymentId: string, signature: string) =>
  verifySignature(`${rzpOrderId}|${paymentId}`, signature, process.env.RAZORPAY_KEY_SECRET ?? "");

const hex = (b: ArrayBuffer) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
// Constant-time check of Razorpay's HMAC-SHA256 over the RAW body.
export async function verifySignature(raw: string, signature: string | null, secret: string): Promise<boolean> {
  if (!signature || !secret) return false;
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const want = hex(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(raw)));
  if (want.length !== signature.length) return false;
  let d = 0;
  for (let i = 0; i < want.length; i++) d |= want.charCodeAt(i) ^ signature.charCodeAt(i);
  return d === 0;
}
