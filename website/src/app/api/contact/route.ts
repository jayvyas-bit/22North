import { z } from "zod";
import { after } from "next/server";
import { allow, tooMany } from "../../../server/ratelimit";
import { supabase, supabaseConfigured } from "../../../server/supabase";
import { sendEmail, emailConfigured } from "../../../server/email";

export const dynamic = "force-dynamic";
const H = { "cache-control": "no-store" };
const Body = z.object({
  name: z.string().trim().min(1).max(80), email: z.string().trim().toLowerCase().email().max(120), message: z.string().trim().min(1).max(4000),
  website: z.string().max(0).optional(), // honeypot: real people leave it empty
});
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]!));

export async function POST(req: Request) {
  if (!(await allow(req, "contact", 5, 3600))) return tooMany();
  const text = await req.text();
  if (text.length > 10_000) return Response.json({ error: "too_large" }, { status: 413, headers: H });
  let raw: unknown = null; try { raw = JSON.parse(text); } catch { /* invalid */ }
  const p = Body.safeParse(raw);
  if (!p.success) return Response.json({ error: "invalid" }, { status: 422, headers: H });
  const { name, email, message } = p.data;
  const to = process.env.OWNER_EMAIL || (process.env.ADMIN_EMAILS ?? "").split(",")[0]?.trim();
  if (!supabaseConfigured() && !(emailConfigured() && to)) return Response.json({ error: "unavailable" }, { status: 503, headers: H });
  if (supabaseConfigured()) {
    const { error } = await supabase().from("contact_messages").insert({ name, email, message });
    if (error) { console.error("contact save failed:", error.message); if (!(emailConfigured() && to)) return Response.json({ error: "failed" }, { status: 500, headers: H }); }
  }
  if (to) after(async () => { await sendEmail({ to, replyTo: email, subject: `New message from ${name}`, html: `<p><b>${esc(name)}</b> (${esc(email)})</p><p style="white-space:pre-wrap">${esc(message)}</p>`, text: `${name} (${email})\n\n${message}` }); });
  return Response.json({ ok: true }, { status: 201, headers: H });
}
