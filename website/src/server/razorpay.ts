import "server-only";
import { ExternalError, fetchT } from "./http";

export const razorpayConfigured = () => !!(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET);
const site = () => (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/$/, "");

// Hosted Payment Link: the buyer is redirected to Razorpay, so card data never touches this site or its scripts.
export async function createPaymentLink(o: { orderId: string; amountPaise: number; name: string; email: string; phone: string }): Promise<{ id: string; url: string }> {
  const auth = "Basic " + btoa(`${process.env.RAZORPAY_KEY_ID}:${process.env.RAZORPAY_KEY_SECRET}`);
  const res = await fetchT("https://api.razorpay.com/v1/payment_links", {
    method: "POST",
    headers: { authorization: auth, "content-type": "application/json" },
    body: JSON.stringify({
      amount: o.amountPaise, currency: "INR", reference_id: o.orderId, description: `22° North order ${o.orderId}`,
      customer: { name: o.name, email: o.email, contact: "+91" + o.phone }, notify: { sms: false, email: false },
      expire_by: Math.floor(Date.now() / 1000) + 30 * 60 + 60, // matches the 30 min stock hold
      callback_url: `${site()}/order/${o.orderId}`, callback_method: "get",
    }),
  }, 15_000, "Razorpay");
  if (!res.ok) {
    // Keep Razorpay's own reason (it carries no secrets) so a failure can be diagnosed from logs and the response.
    const e: any = await res.json().catch(() => ({}));
    throw new ExternalError(`razorpay ${res.status}: ${e?.error?.description ?? "no detail"}`, "definite");
  }
  const j: any = await res.json();
  return { id: j.id, url: j.short_url };
}

// The hosted URL of a link we already made, if it can still be paid. Lets a repeated checkout reuse it instead of making a second link.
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
