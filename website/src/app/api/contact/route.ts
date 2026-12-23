import { esc } from "../../../server/email-layout";
import { z } from "zod";
import { after } from "next/server";
import { allow, tooMany } from "../../../server/ratelimit";
import { supabase, supabaseConfigured } from "../../../server/supabase";
import { sendEmail, emailConfigured } from "../../../server/email";

export const dynamic = "force-dynamic";
const H = { "cache-control": "no-store" };
const Body = z.object({
  name: z.string().trim().min(1).max(80), email: z.string().trim().toLowerCase().email().max(120), message: z.string().trim().min(1).max(4000),
  topic: z.enum(["Order or delivery", "Product advice", "Gifting", "Something else"]).optional(), order: z.string().trim().max(20).regex(/^[A-Za-z0-9-]*$/).optional(),
  website: z.string().max(0).optional(), // honeypot: real people leave it empty
});

export async function POST(req: Request) {
  if (!(await allow(req, "contact", 5, 3600))) return tooMany();
  const text = await req.text();
  if (text.length > 10_000) return Response.json({ error: "too_large" }, { status: 413, headers: H });
  let raw: unknown = null; try { raw = JSON.parse(text); } catch { /* invalid */ }
  const p = Body.safeParse(raw);
  if (!p.success) return Response.json({ error: "invalid" }, { status: 422, headers: H });
  const { name, email, topic, order } = p.data;
  const message = (topic ? `Topic: ${topic}\n` : "") + (order ? `Order: ${order}\n` : "") + (topic || order ? "\n" : "") + p.data.message;
  const to = process.env.OWNER_EMAIL || (process.env.ADMIN_EMAILS ?? "").split(",")[0]?.trim();
  if (!supabaseConfigured() && !(emailConfigured() && to)) return Response.json({ error: "unavailable" }, { status: 503, headers: H });
  let ticket: string | undefined;
  if (supabaseConfigured()) {
    const { data: row, error } = await supabase().from("contact_messages").insert({ name, email, message }).select("id").single();
    if (row) ticket = "T-" + String(row.id).padStart(4, "0");
    if (error) { console.error("contact save failed:", error.message); if (!(emailConfigured() && to)) return Response.json({ error: "failed" }, { status: 500, headers: H }); }
  }
  if (to) after(async () => { await sendEmail({ to, replyTo: email, subject: `${ticket ? `[${ticket}] ` : ""}${topic ? topic + ": " : ""}New message from ${name}`, html: `<p><b>${esc(name)}</b> (${esc(email)})</p><p style="white-space:pre-wrap">${esc(message)}</p>`, text: `${name} (${email})\n\n${message}` }); });
  // Tell the sender it arrived, with a number they can quote when they write again.
  // Only twice a day per address, so the form cannot be used to mail someone else's inbox repeatedly.
  if (ticket && emailConfigured() && (await allow(req, "contact-ack", 2, 86400, email))) after(async () => { await sendEmail({ to: email, subject: `We have your message (${ticket})`, html: `<p>Hello ${esc(name)},</p><p>Thank you for writing to 22° North. Your message is ticket <b>${ticket}</b>. We reply within 2 working days, Monday to Saturday. If you write again about this, please quote the number.</p><p>22° North</p>`, text: `Hello ${name},\n\nThank you for writing to 22° North. Your message is ticket ${ticket}. We reply within 2 working days, Monday to Saturday. If you write again about this, please quote the number.\n\n22° North` }); });
  return Response.json({ ok: true, ticket }, { status: 201, headers: H });
}
