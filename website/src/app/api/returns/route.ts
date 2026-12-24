import { esc } from "../../../server/email-layout";
import { z } from "zod";
import { after } from "next/server";
import { allow, tooMany } from "../../../server/ratelimit";
import { orders } from "../../../server/orders";
import { supabase, supabaseConfigured } from "../../../server/supabase";
import { sendEmail, emailConfigured } from "../../../server/email";

export const dynamic = "force-dynamic";
const H = { "cache-control": "no-store" };
const Body = z.object({
  orderId: z.string().trim().toUpperCase().regex(/^22N-[0-9A-F]{8}$/), email: z.string().trim().toLowerCase().email().max(120),
  kind: z.enum(["refund", "replacement"]), reason: z.enum(["damaged", "wrong_item", "defective", "other"]), details: z.string().trim().min(1).max(2000),
  website: z.string().max(0).optional(),
}).strict();
const WINDOW_DAYS = 7;

// A customer asks for a return or replacement. Needs the order number AND its email, like order lookup. Delivered or shipped orders only.
export async function POST(req: Request) {
  if (!(await allow(req, "returns", 5, 3600))) return tooMany();
  const text = await req.text();
  if (text.length > 6000) return Response.json({ error: "too_large" }, { status: 413, headers: H });
  let raw: unknown = null; try { raw = JSON.parse(text); } catch { /* invalid */ }
  const p = Body.safeParse(raw);
  if (!p.success) return Response.json({ error: "invalid" }, { status: 422, headers: H });
  const b = p.data;
  if (!(await allow(req, "returns-order", 5, 3600, b.orderId))) return tooMany();
  if (!supabaseConfigured()) return Response.json({ error: "unavailable" }, { status: 503, headers: H });
  const o = await orders.get(b.orderId);
  if (!o || o.email.toLowerCase() !== b.email) return Response.json({ error: "not_found" }, { status: 404, headers: H });
  if (!["shipped", "delivered"].includes(o.status)) return Response.json({ error: "not_delivered" }, { status: 409, headers: H });
  if (Date.now() - new Date(o.createdAt).getTime() > (WINDOW_DAYS + 30) * 86400_000) return Response.json({ error: "too_old" }, { status: 409, headers: H }); // outer cap for shipped orders, where we have no delivery date yet
  if (o.status === "delivered") { // updated_at is stamped when the status flips, the same proxy the review emails use; 3 days of grace for a late status update
    const { data: st } = await supabase().from("orders").select("updated_at").eq("id", o.id).maybeSingle();
    const at = st?.updated_at ? Date.parse(st.updated_at) : NaN;
    if (Number.isFinite(at) && Date.now() - at > (WINDOW_DAYS + 3) * 86400_000) return Response.json({ error: "too_old" }, { status: 409, headers: H });
  }
  const open = await supabase().from("return_requests").select("id").eq("order_id", o.id).in("status", ["requested", "approved"]).limit(1);
  if (open.data?.length) return Response.json({ error: "already_open" }, { status: 409, headers: H });
  const { data: row, error } = await supabase().from("return_requests").insert({ order_id: o.id, email: b.email, kind: b.kind, reason: b.reason, details: b.details }).select("id").single();
  if (error || !row) { console.error("return save failed:", error?.message); return Response.json({ error: "failed" }, { status: 500, headers: H }); }
  const ref = "R-" + String(row.id).padStart(4, "0");
  const to = process.env.OWNER_EMAIL || (process.env.ADMIN_EMAILS ?? "").split(",")[0]?.trim();
  if (emailConfigured()) after(async () => {
    if (to) await sendEmail({ to, replyTo: b.email, subject: `[${ref}] ${b.kind === "refund" ? "Refund" : "Replacement"} request for ${o.id}`, html: `<p>${esc(b.email)} asks for a ${b.kind} on <b>${o.id}</b> (${esc(b.reason)}).</p><p style="white-space:pre-wrap">${esc(b.details)}</p><p>Open Returns in the admin to answer it.</p>`, text: `${b.email} asks for a ${b.kind} on ${o.id} (${b.reason}).\n\n${b.details}\n\nOpen Returns in the admin to answer it.` });
    await sendEmail({ to: b.email, subject: `We have your request (${ref})`, html: `<p>Thank you for telling us. Your request for order ${o.id} is <b>${ref}</b>.</p><p>Please reply to this email with clear photos of the item and the packaging, and keep the original box. We reply within 2 working days, Monday to Saturday.</p><p>22° North</p>`, text: `Thank you for telling us. Your request for order ${o.id} is ${ref}.\n\nPlease reply to this email with clear photos of the item and the packaging, and keep the original box. We reply within 2 working days, Monday to Saturday.\n\n22° North` });
  });
  return Response.json({ ok: true, ref }, { status: 201, headers: H });
}
