import "server-only";
import { report } from "./errors";
import { sendWhatsApp } from "./whatsapp";
import { orders, type OrderView } from "./orders";
import type { Reason } from "./cancel-reasons";
import { orderConfirmation, orderShipped, orderDelivered, orderCancelled, addressRequest, orderRefunded, orderOutForDelivery, deliveryProblem, backInStock, ownerAlert, type Msg } from "./email-templates";
import { reviewUrl } from "./reviews";
import { registerPhotos, type Site } from "./email-layout";
import { getCatalog } from "./catalog";
import { supabase, supabaseConfigured } from "./supabase";
import { tagLinks } from "./email-metrics-core";
import { logEvent } from "./email-metrics";

// Transactional email through Resend's HTTP API (no SDK). A failed email must never fail an order,
// so every send swallows its error and logs it.
const SITE = () => (process.env.NEXT_PUBLIC_SITE_URL ?? "https://22north-website.vercel.app").replace(/\/$/, "");
const FROM = () => process.env.EMAIL_FROM || "22° North <onboarding@resend.dev>";
export const emailConfigured = () => !!process.env.RESEND_API_KEY;


/** `campaign` names the kind of email (see CAMPAIGNS). With it, every link back to the shop is tagged and the send is counted for the results screen. */
export async function sendEmail(m: { to: string; subject: string; html: string; text: string; replyTo?: string; unsubscribeUrl?: string; campaign?: string }): Promise<boolean> {
  if (!emailConfigured()) return false;
  if (m.campaign) m = { ...m, html: tagLinks(m.html, SITE(), m.campaign), text: tagLinks(m.text, SITE(), m.campaign) };
  const ok = await deliver(m);
  if (ok && m.campaign) await logEvent(m.campaign, "sent");
  return ok;
}
async function deliver(m: { to: string; subject: string; html: string; text: string; replyTo?: string; unsubscribeUrl?: string }): Promise<boolean> {
  const replyTo = m.replyTo ?? (process.env.EMAIL_REPLY_TO || undefined);
  const payload = JSON.stringify({
    from: FROM(), to: [m.to], subject: m.subject, html: m.html, text: m.text, ...(replyTo ? { reply_to: replyTo } : {}),
    ...(m.unsubscribeUrl ? { headers: { "List-Unsubscribe": `<${m.unsubscribeUrl}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" } } : {}),
  });
  // One retry for a network blip or a 5xx; never wait more than ~8s per try so a slow provider cannot hold a request open.
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await fetch("https://api.resend.com/emails", { method: "POST", headers: { authorization: `Bearer ${process.env.RESEND_API_KEY}`, "content-type": "application/json" }, body: payload, signal: AbortSignal.timeout(8000) });
      if (res.ok) return true;
      const detail = (await res.text()).slice(0, 200);
      console.error("email failed", res.status, detail);
      if (res.status < 500) { await report(new Error(`email ${res.status}: ${detail}`), { where: "email.send", extra: { subject: m.subject } }); return false; }
    } catch (e) {
      console.error("email error", e);
      if (attempt === 1) await report(e, { where: "email.send", extra: { subject: m.subject } });
    }
  }
  return false;
}

export const site = (): Site => ({ url: SITE(), address: process.env.NEXT_PUBLIC_STUDIO_ADDRESS, phone: process.env.NEXT_PUBLIC_PHONE, business: process.env.BUSINESS_NAME || undefined, email: process.env.NEXT_PUBLIC_BIZ_EMAIL || undefined });
const toCustomer = (o: OrderView, m: Msg, campaign: string, wa?: "confirmed" | "shipped" | "delivered") => Promise.all([sendEmail({ to: o.email, ...m, campaign }), wa ? sendWhatsApp(wa, o) : false]).then(([e]) => e);

const warm = async () => { try { registerPhotos(await getCatalog({ includeHidden: true })); } catch { /* emails still send, just without a photo */ } };
export const sendOrderConfirmation = async (o: OrderView) => (await warm(), toCustomer(o, orderConfirmation(site(), o), "order-confirmed", "confirmed"));
export const sendShipped = async (o: OrderView) => (await warm(), toCustomer(o, orderShipped(site(), o), "order-shipped", "shipped"));
export const sendDelivered = async (o: OrderView) => (await warm(), toCustomer(o, orderDelivered(site(), o, reviewUrl(SITE(), o.id)), "order-delivered", "delivered"));
export const sendAddressRequest = async (o: OrderView) => toCustomer(o, addressRequest(site(), o), "address-request");
export const sendCancelled = async (o: OrderView, reason?: Reason | null) => (await warm(), toCustomer(o, orderCancelled(site(), o, reason), "order-cancelled"));
export const sendRefunded = async (o: OrderView, reason?: Reason | null) => { await warm(); const x = await orders.extras([o.id]).catch(() => null); return toCustomer(o, orderRefunded(site(), { ...o, refundedPaise: x?.get(o.id)?.refundedPaise }, reason), "order-refunded"); };
/** Once per order and kind: the "already sent" table (migration 0029) is what stops a repeated courier scan emailing twice. Without it, nothing is sent. */
async function once(kind: string, id: string, send: () => Promise<boolean>): Promise<boolean> {
  if (!supabaseConfigured()) return false;
  const { error } = await supabase().from("automation_sent").insert({ kind, ref: id });
  if (error) return false; // already sent (23505), or the table is missing: stay quiet
  const ok = await send();
  if (!ok) await supabase().from("automation_sent").delete().eq("kind", kind).eq("ref", id);
  return ok;
}
export const sendOutForDelivery = async (o: OrderView) => once("ofd", o.id, async () => (await warm(), toCustomer(o, orderOutForDelivery(site(), o), "out-for-delivery")));
export const sendDeliveryProblem = async (o: OrderView, reason?: string, attempt = 1) => once("ndr" + attempt, o.id, async () => (await warm(), toCustomer(o, deliveryProblem(site(), o, reason), "delivery-problem")));
export const sendBackInStock = (to: string, product: { name: string; slug: string; tagline?: string }) => sendEmail({ to, ...backInStock(site(), product), campaign: "back-in-stock" });

// To the owner: a new order to pack. Goes to OWNER_EMAIL, else the first ADMIN_EMAILS address.
export async function sendOwnerAlert(o: OrderView) {
  const to = process.env.OWNER_EMAIL || (process.env.ADMIN_EMAILS ?? "").split(",")[0]?.trim();
  if (!to) return false;
  await warm();
  const ship = await orders.address(o.id).catch(() => null);
  return sendEmail({ to, replyTo: o.email, ...ownerAlert(site(), { ...o, ship }) });
}
