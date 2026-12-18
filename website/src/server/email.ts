import "server-only";
import { sendWhatsApp } from "./whatsapp";
import type { OrderView } from "./orders";
import { orderConfirmation, orderShipped, orderDelivered, orderCancelled, orderRefunded, backInStock, ownerAlert, type Msg } from "./email-templates";
import { reviewUrl } from "./reviews";
import { registerPhotos, type Site } from "./email-layout";
import { getCatalog } from "./catalog";

// Transactional email through Resend's HTTP API (no SDK). A failed email must never fail an order,
// so every send swallows its error and logs it.
const SITE = () => (process.env.NEXT_PUBLIC_SITE_URL ?? "https://22north-website.vercel.app").replace(/\/$/, "");
const FROM = () => process.env.EMAIL_FROM || "22° North <onboarding@resend.dev>";
export const emailConfigured = () => !!process.env.RESEND_API_KEY;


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

export const site = (): Site => ({ url: SITE(), address: process.env.NEXT_PUBLIC_STUDIO_ADDRESS, phone: process.env.NEXT_PUBLIC_PHONE, business: process.env.BUSINESS_NAME || undefined });
const toCustomer = (o: OrderView, m: Msg, wa?: "confirmed" | "shipped" | "delivered") => Promise.all([sendEmail({ to: o.email, ...m }), wa ? sendWhatsApp(wa, o) : false]).then(([e]) => e);

const warm = async () => { try { registerPhotos(await getCatalog({ includeHidden: true })); } catch { /* emails still send, just without a photo */ } };
export const sendOrderConfirmation = async (o: OrderView) => (await warm(), toCustomer(o, orderConfirmation(site(), o), "confirmed"));
export const sendShipped = async (o: OrderView) => (await warm(), toCustomer(o, orderShipped(site(), o), "shipped"));
export const sendDelivered = async (o: OrderView) => (await warm(), toCustomer(o, orderDelivered(site(), o, reviewUrl(SITE(), o.id)), "delivered"));
export const sendCancelled = async (o: OrderView) => (await warm(), toCustomer(o, orderCancelled(site(), o)));
export const sendRefunded = async (o: OrderView) => (await warm(), toCustomer(o, orderRefunded(site(), o)));
export const sendBackInStock = (to: string, product: { name: string; slug: string; tagline?: string }) => sendEmail({ to, ...backInStock(site(), product) });

// To the owner: a new order to pack. Goes to OWNER_EMAIL, else the first ADMIN_EMAILS address.
export async function sendOwnerAlert(o: OrderView) {
  const to = process.env.OWNER_EMAIL || (process.env.ADMIN_EMAILS ?? "").split(",")[0]?.trim();
  if (!to) return false;
  await warm();
  return sendEmail({ to, replyTo: o.email, ...ownerAlert(site(), o) });
}
