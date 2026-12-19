import { esc } from "../../../../server/email-layout";
import { z } from "zod";
import { after } from "next/server";
import { requireAdmin } from "../../../../server/admin";
import { logAdmin } from "../../../../server/audit";
import { supabase, supabaseConfigured } from "../../../../server/supabase";
import { sendEmail, emailConfigured } from "../../../../server/email";
import { allow, tooMany } from "../../../../server/ratelimit";
import { readJson } from "../../../../server/admin-input";

export const dynamic = "force-dynamic";
const H = { "cache-control": "no-store" };

export async function GET(req: Request) {
  if (!(await requireAdmin(req, "returns.manage"))) return Response.json({ error: "forbidden" }, { status: 403, headers: H });
  if (!supabaseConfigured()) return Response.json({ items: [] }, { headers: H });
  const { data, error } = await supabase().from("return_requests").select("id,order_id,email,kind,reason,details,status,admin_note,created_at").order("created_at", { ascending: false }).limit(300);
  if (error) return Response.json({ error: error.code === "42P01" ? "migration_needed" : "failed", message: "Could not load return requests." }, { status: 503, headers: H });
  return Response.json({ items: (data ?? []).map((r) => ({ id: r.id, orderId: r.order_id, email: r.email, kind: r.kind, reason: r.reason, details: r.details, status: r.status, note: r.admin_note, createdAt: r.created_at })) }, { headers: H });
}

// Set the status and a note. Approving or rejecting also emails the customer the note. Refunds themselves are done from the order (Orders, Refund).
export async function PATCH(req: Request) {
  const who = await requireAdmin(req, "returns.manage");
  if (!who) return Response.json({ error: "forbidden" }, { status: 403, headers: H });
  const p = z.object({ id: z.number().int().positive(), status: z.enum(["requested", "approved", "rejected", "completed"]), note: z.string().trim().max(1000).default("") }).strict().safeParse(await readJson(req, 3000));
  if (!p.success || !supabaseConfigured()) return Response.json({ error: "invalid" }, { status: 422, headers: H });
  if (!(await allow(req, "admin-returns", 60, 60))) return tooMany();
  const before = (await supabase().from("return_requests").select("email,order_id,status").eq("id", p.data.id).maybeSingle()).data;
  if (!before) return Response.json({ error: "not_found" }, { status: 404, headers: H });
  // Only changes the request if it is still in the status this admin saw: two admins (or a double click) cannot both approve and both email the customer.
  const { data: done, error } = await supabase().from("return_requests").update({ status: p.data.status, admin_note: p.data.note }).eq("id", p.data.id).eq("status", before.status).select("id");
  if (error) return Response.json({ error: "failed", message: "Could not save. Nothing was changed." }, { status: 503, headers: H });
  if (!done?.length) return Response.json({ error: "changed", message: "Someone else already changed this request. Reload to see it." }, { status: 409, headers: H });
  await logAdmin(who.email, `return ${p.data.status}`, before.order_id, `R-${String(p.data.id).padStart(4, "0")}${before.status !== p.data.status ? ` (was ${before.status})` : ""}`);
  if (before.status !== p.data.status && (p.data.status === "approved" || p.data.status === "rejected") && !emailConfigured()) await logAdmin(who.email, "email not sent", before.order_id, `email is not set up, so the customer was not told about ${p.data.status}`);
  if (before.status !== p.data.status && (p.data.status === "approved" || p.data.status === "rejected") && emailConfigured()) {
    const ref = "R-" + String(p.data.id).padStart(4, "0"), ok = p.data.status === "approved";
    after(async () => { const sent = await sendEmail({ to: before.email, subject: `Your request ${ref} is ${ok ? "approved" : "not approved"}`, html: `<p>About your request <b>${ref}</b> for order ${before.order_id}: it is ${ok ? "approved" : "not approved"}.</p>${p.data.note ? `<p style="white-space:pre-wrap">${esc(p.data.note)}</p>` : ""}<p>22° North</p>`, text: `About your request ${ref} for order ${before.order_id}: it is ${ok ? "approved" : "not approved"}.\n\n${p.data.note}\n\n22° North` }); if (!sent) await logAdmin(who.email, "email not sent", before.order_id, `${ref} ${p.data.status} email to the customer failed`); });
  }
  return Response.json({ ok: true }, { headers: H });
}
