import "server-only";
import type { OrderView } from "./orders";

// Transactional email through Resend's HTTP API (no SDK). A failed email must never fail an order,
// so every send swallows its error and logs it.
const SITE = () => (process.env.NEXT_PUBLIC_SITE_URL ?? "https://22north-website.vercel.app").replace(/\/$/, "");
const FROM = () => process.env.EMAIL_FROM || "22° North <onboarding@resend.dev>";
export const emailConfigured = () => !!process.env.RESEND_API_KEY;

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const inr = (paise: number) => "₹" + (paise / 100).toLocaleString("en-IN", { maximumFractionDigits: 2 });

export async function sendEmail(m: { to: string; subject: string; html: string; text: string; replyTo?: string }): Promise<boolean> {
  if (!emailConfigured()) return false;
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { authorization: `Bearer ${process.env.RESEND_API_KEY}`, "content-type": "application/json" },
      body: JSON.stringify({ from: FROM(), to: [m.to], subject: m.subject, html: m.html, text: m.text, ...(m.replyTo ? { reply_to: m.replyTo } : {}) }),
    });
    if (!res.ok) console.error("email failed", res.status, (await res.text()).slice(0, 200));
    return res.ok;
  } catch (e) { console.error("email error", e); return false; }
}

// One plain layout for every message: cream page, dark text, one solid button. No images, so nothing is blocked.
function layout(title: string, body: string, cta?: { label: string; url: string }) {
  return `<!doctype html><html><body style="margin:0;background:#F9F4E8;color:#241C17;font-family:Georgia,'Times New Roman',serif">
<div style="max-width:560px;margin:0 auto;padding:32px 24px">
<p style="margin:0 0 24px;font-size:18px;letter-spacing:.02em">22° North</p>
<h1 style="margin:0 0 16px;font-size:26px;font-weight:400;line-height:1.25">${esc(title)}</h1>
${body}
${cta ? `<p style="margin:24px 0 0"><a href="${esc(cta.url)}" style="display:inline-block;background:#241C17;color:#F9F4E8;text-decoration:none;padding:12px 24px;border-radius:999px;font-family:Arial,sans-serif;font-size:15px">${esc(cta.label)}</a></p>` : ""}
<p style="margin:32px 0 0;font-size:13px;color:#6B5E54;font-family:Arial,sans-serif">Made by hand in India. Reply to this email if you need anything.</p>
</div></body></html>`;
}

const p = (s: string) => `<p style="margin:0 0 16px;font-size:16px;line-height:1.5">${s}</p>`;
function lines(o: OrderView) {
  const rows = o.lines.map((l) => `<tr><td style="padding:6px 0">${esc(l.name)} × ${l.qty}</td><td style="padding:6px 0;text-align:right">${inr(l.unitPaise * l.qty)}</td></tr>`).join("");
  const extra = (label: string, v: number) => (v ? `<tr><td style="padding:6px 0">${label}</td><td style="padding:6px 0;text-align:right">${inr(v)}</td></tr>` : "");
  return `<table style="width:100%;border-collapse:collapse;font-size:15px;margin:8px 0 16px">${rows}${extra("Delivery", o.shippingPaise)}${extra("Pay on delivery fee", o.codFeePaise)}
<tr><td style="padding:10px 0 0;border-top:1px solid #D9CDB6;font-weight:bold">Total${o.method === "cod" ? " (pay on delivery)" : ""}</td><td style="padding:10px 0 0;border-top:1px solid #D9CDB6;text-align:right;font-weight:bold">${inr(o.totalPaise)}</td></tr></table>`;
}
const textLines = (o: OrderView) => o.lines.map((l) => `${l.name} x ${l.qty}  ${inr(l.unitPaise * l.qty)}`).join("\n") + `\nTotal: ${inr(o.totalPaise)}`;
const trackUrl = (o: OrderView) => `${SITE()}/track?id=${o.id}`;

export async function sendOrderConfirmation(o: OrderView) {
  const paid = o.method === "online";
  return sendEmail({
    to: o.email,
    subject: `Your 22° North order ${o.id}`,
    html: layout(paid ? "Payment received. Thank you." : "Order placed. Thank you.",
      p(`Your order number is <b>${esc(o.id)}</b>. ${paid ? "We have your payment and will pack it by hand." : "We will pack it by hand and you pay when it arrives."} We will email you again when it ships.`) + lines(o),
      { label: "Track your order", url: trackUrl(o) }),
    text: `Thank you. Your order ${o.id} is ${paid ? "paid" : "placed"}.\n\n${textLines(o)}\n\nTrack it: ${trackUrl(o)}`,
  });
}

export async function sendShipped(o: OrderView) {
  const ref = o.trackingRef ? p(`Tracking reference: <b>${esc(o.trackingRef)}</b>`) : "";
  return sendEmail({
    to: o.email,
    subject: `Your 22° North order ${o.id} has shipped`,
    html: layout("It is on its way.", p(`Order <b>${esc(o.id)}</b> has left us.`) + ref, { label: "Track your order", url: trackUrl(o) }),
    text: `Order ${o.id} has shipped.${o.trackingRef ? `\nTracking reference: ${o.trackingRef}` : ""}\n\nTrack it: ${trackUrl(o)}`,
  });
}

// To the owner: a new order to pack. Goes to OWNER_EMAIL, else the first ADMIN_EMAILS address.
export async function sendOwnerAlert(o: OrderView) {
  const to = process.env.OWNER_EMAIL || (process.env.ADMIN_EMAILS ?? "").split(",")[0]?.trim();
  if (!to) return false;
  return sendEmail({
    to, replyTo: o.email,
    subject: `New order ${o.id}: ${inr(o.totalPaise)} (${o.method === "cod" ? "pay on delivery" : "paid"})`,
    html: layout("New order to pack", p(`<b>${esc(o.id)}</b> from ${esc(o.email)}.`) + lines(o), { label: "Open orders", url: `${SITE()}/admin` }),
    text: `New order ${o.id} from ${o.email}\n\n${textLines(o)}\n\n${SITE()}/admin`,
  });
}
