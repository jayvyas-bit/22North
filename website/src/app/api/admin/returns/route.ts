import { z } from "zod";
import { after } from "next/server";
import { requireAdmin } from "../../../../server/admin";
import { logAdmin } from "../../../../server/audit";
import { supabase, supabaseConfigured } from "../../../../server/supabase";
import { sendEmail, emailConfigured } from "../../../../server/email";

export const dynamic = "force-dynamic";
const H = { "cache-control": "no-store" };
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]!));

export async function GET(req: Request) {
  if (!(await requireAdmin(req, "staff"))) return Response.json({ error: "forbidden" }, { status: 403, headers: H });
  if (!supabaseConfigured()) return Response.json({ items: [] }, { headers: H });
  const { data, error } = await supabase().from("return_requests").select("id,order_id,email,kind,reason,details,status,admin_note,created_at").order("created_at", { ascending: false }).limit(300);
  if (error) return Response.json({ error: "failed" }, { status: 500, headers: H });
  return Response.json({ items: (data ?? []).map((r) => ({ id: r.id, orderId: r.order_id, email: r.email, kind: r.kind, reason: r.reason, details: r.details, status: r.status, note: r.admin_note, createdAt: r.created_at })) }, { headers: H });
}

// Set the status and a note. Approving or rejecting also emails the customer the note. Refunds themselves are done from the order (Orders, Refund).
export async function PATCH(req: Request) {
  const who = await requireAdmin(req, "staff");
  if (!who) return Response.json({ error: "forbidden" }, { status: 403, headers: H });
  const p = z.object({ id: z.number().int().positive(), status: z.enum(["requested", "approved", "rejected", "completed"]), note: z.string().trim().max(1000).default("") }).strict().safeParse(await req.json().catch(() => null));
  if (!p.success || !supabaseConfigured()) return Response.json({ error: "invalid" }, { status: 422, headers: H });
  const before = (await supabase().from("return_requests").select("email,order_id,status").eq("id", p.data.id).maybeSingle()).data;
  if (!before) return Response.json({ error: "not_found" }, { status: 404, headers: H });
  const { error } = await supabase().from("return_requests").update({ status: p.data.status, admin_note: p.data.note }).eq("id", p.data.id);
  if (error) return Response.json({ error: "failed" }, { status: 500, headers: H });
  await logAdmin(who.email, `return ${p.data.status}`, before.order_id, `R-${String(p.data.id).padStart(4, "0")}`);
  if (before.status !== p.data.status && (p.data.status === "approved" || p.data.status === "rejected") && emailConfigured()) {
    const ref = "R-" + String(p.data.id).padStart(4, "0"), ok = p.data.status === "approved";
    after(async () => { await sendEmail({ to: before.email, subject: `Your request ${ref} is ${ok ? "approved" : "not approved"}`, html: `<p>About your request <b>${ref}</b> for order ${before.order_id}: it is ${ok ? "approved" : "not approved"}.</p>${p.data.note ? `<p style="white-space:pre-wrap">${esc(p.data.note)}</p>` : ""}<p>22° North</p>`, text: `About your request ${ref} for order ${before.order_id}: it is ${ok ? "approved" : "not approved"}.\n\n${p.data.note}\n\n22° North` }); });
  }
  return Response.json({ ok: true }, { headers: H });
}
