import { z } from "zod";
import { requireAdmin } from "../../../../server/admin";
import { logAdmin } from "../../../../server/audit";
import { supabase, supabaseConfigured } from "../../../../server/supabase";

export const dynamic = "force-dynamic";
const H = { "cache-control": "no-store" };
const deny = () => Response.json({ error: "forbidden" }, { status: 403, headers: H });
const envOwners = () => (process.env.ADMIN_EMAILS ?? "").split(",").map((x) => x.trim().toLowerCase()).filter(Boolean);
const Email = z.string().trim().toLowerCase().email().max(120);

// Owner only. The team list: owners fixed in Vercel (read-only here) plus people added in this screen.
export async function GET(req: Request) {
  if (!(await requireAdmin(req))) return deny();
  const rows = supabaseConfigured() ? (await supabase().from("admins").select("email,role,active,added_by,created_at").order("created_at")).data ?? [] : [];
  return Response.json({ fixed: envOwners(), members: rows, canEdit: supabaseConfigured() }, { headers: H });
}

// Add someone. They get an email to choose a password, and can open the admin as soon as they have signed in.
export async function POST(req: Request) {
  const who = await requireAdmin(req);
  if (!who) return deny();
  const p = z.object({ email: Email, role: z.enum(["owner", "staff"]) }).strict().safeParse(await req.json().catch(() => null));
  if (!p.success || !supabaseConfigured()) return Response.json({ error: "invalid" }, { status: 422, headers: H });
  if (envOwners().includes(p.data.email)) return Response.json({ error: "already_owner" }, { status: 409, headers: H });
  const ins = await supabase().from("admins").upsert({ email: p.data.email, role: p.data.role, active: true, added_by: who.email });
  if (ins.error) return Response.json({ error: "failed" }, { status: 500, headers: H });
  // Invite only if they have no account yet; an existing account (a customer, say) just gains access.
  let invited = false;
  const inv = await supabase().auth.admin.inviteUserByEmail(p.data.email, { redirectTo: new URL(req.url).origin + "/admin" });
  if (!inv.error) invited = true;
  await logAdmin(who.email, "team added", p.data.email, p.data.role);
  return Response.json({ ok: true, invited }, { headers: H });
}

// Change a role, or switch someone off and on.
export async function PATCH(req: Request) {
  const who = await requireAdmin(req);
  if (!who) return deny();
  const p = z.object({ email: Email, role: z.enum(["owner", "staff"]).optional(), active: z.boolean().optional() }).strict().safeParse(await req.json().catch(() => null));
  if (!p.success || !supabaseConfigured()) return Response.json({ error: "invalid" }, { status: 422, headers: H });
  if (p.data.email === who.email) return Response.json({ error: "not_yourself" }, { status: 409, headers: H });
  const patch: Record<string, unknown> = {};
  if (p.data.role) patch.role = p.data.role;
  if (p.data.active !== undefined) patch.active = p.data.active;
  const r = await supabase().from("admins").update(patch).eq("email", p.data.email);
  if (r.error) return Response.json({ error: "failed" }, { status: 500, headers: H });
  await logAdmin(who.email, "team changed", p.data.email, JSON.stringify(patch));
  return Response.json({ ok: true }, { headers: H });
}

export async function DELETE(req: Request) {
  const who = await requireAdmin(req);
  if (!who) return deny();
  const p = z.object({ email: Email }).strict().safeParse(await req.json().catch(() => null));
  if (!p.success || !supabaseConfigured()) return Response.json({ error: "invalid" }, { status: 422, headers: H });
  if (p.data.email === who.email) return Response.json({ error: "not_yourself" }, { status: 409, headers: H });
  const r = await supabase().from("admins").delete().eq("email", p.data.email);
  if (r.error) return Response.json({ error: "failed" }, { status: 500, headers: H });
  await logAdmin(who.email, "team removed", p.data.email);
  return Response.json({ ok: true }, { headers: H });
}
