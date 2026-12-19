import { z } from "zod";
import { requireAdmin, managerRefundLimit } from "../../../../server/admin";
import { ASSIGNABLE, ROLES, leavesNoOwner, normalizeRole } from "../../../../server/permissions";
import { logAdmin } from "../../../../server/audit";
import { supabase, supabaseConfigured } from "../../../../server/supabase";

export const dynamic = "force-dynamic";
const H = { "cache-control": "no-store" };
const deny = () => Response.json({ error: "forbidden" }, { status: 403, headers: H });
const envOwners = () => (process.env.ADMIN_EMAILS ?? "").split(",").map((x) => x.trim().toLowerCase()).filter(Boolean);
const RoleZ = z.enum(ROLES as unknown as [string, ...string[]]);
const Email = z.string().trim().toLowerCase().email().max(120);

// Owner only. The team list: owners fixed in Vercel (read-only here) plus people added in this screen.
export async function GET(req: Request) {
  if (!(await requireAdmin(req, "team.manage"))) return deny();
  const rows = supabaseConfigured() ? (await supabase().from("admins").select("email,role,active,added_by,created_at").order("created_at")).data ?? [] : [];
  return Response.json({ fixed: envOwners(), members: rows.map((m) => ({ ...m, role: normalizeRole(m.role) })), canEdit: supabaseConfigured(), roles: ASSIGNABLE, managerRefundLimitRupees: Math.round((await managerRefundLimit()) / 100) }, { headers: H });
}

// Add someone. They get an email to choose a password, and can open the admin as soon as they have signed in.
export async function POST(req: Request) {
  const who = await requireAdmin(req, "team.manage");
  if (!who) return deny();
  const p = z.object({ email: Email, role: z.enum(ASSIGNABLE as [string, ...string[]]) }).strict().safeParse(await req.json().catch(() => null));
  if (!p.success || !supabaseConfigured()) return Response.json({ error: "invalid" }, { status: 422, headers: H });
  if (envOwners().includes(p.data.email)) return Response.json({ error: "already_owner" }, { status: 409, headers: H });
  const cur = (await supabase().from("admins").select("email,role,active")).data ?? [];
  if (leavesNoOwner(envOwners(), cur, p.data.email, { role: p.data.role })) return Response.json({ error: "last_owner" }, { status: 409, headers: H });
  const ins = await supabase().from("admins").upsert({ email: p.data.email, role: p.data.role, active: true, added_by: who.email });
  if (ins.error) return Response.json({ error: /admins_role_check|violates check/.test(ins.error.message) ? "migration_needed" : "failed" }, { status: 500, headers: H });
  // Invite only if they have no account yet; an existing account (a customer, say) just gains access.
  let invited = false;
  const inv = await supabase().auth.admin.inviteUserByEmail(p.data.email, { redirectTo: new URL(req.url).origin + "/admin" });
  if (!inv.error) invited = true;
  await logAdmin(who.email, "team added", p.data.email, p.data.role);
  return Response.json({ ok: true, invited }, { headers: H });
}

// Change a role, or switch someone off and on.
export async function PATCH(req: Request) {
  const who = await requireAdmin(req, "team.manage");
  if (!who) return deny();
  const p = z.object({ email: Email, role: RoleZ.optional(), active: z.boolean().optional() }).strict().safeParse(await req.json().catch(() => null));
  if (!p.success || !supabaseConfigured()) return Response.json({ error: "invalid" }, { status: 422, headers: H });
  if (p.data.email === who.email) return Response.json({ error: "not_yourself" }, { status: 409, headers: H });
  const rows = (await supabase().from("admins").select("email,role,active")).data ?? [];
  if (leavesNoOwner(envOwners(), rows, p.data.email, { role: p.data.role, active: p.data.active })) return Response.json({ error: "last_owner" }, { status: 409, headers: H });
  const patch: Record<string, unknown> = {};
  if (p.data.role) patch.role = p.data.role;
  if (p.data.active !== undefined) patch.active = p.data.active;
  const r = await supabase().from("admins").update(patch).eq("email", p.data.email);
  if (r.error) return Response.json({ error: /admins_role_check|violates check/.test(r.error.message) ? "migration_needed" : "failed" }, { status: 500, headers: H });
  await logAdmin(who.email, "team changed", p.data.email, JSON.stringify(patch));
  return Response.json({ ok: true }, { headers: H });
}

export async function DELETE(req: Request) {
  const who = await requireAdmin(req, "team.manage");
  if (!who) return deny();
  const p = z.object({ email: Email }).strict().safeParse(await req.json().catch(() => null));
  if (!p.success || !supabaseConfigured()) return Response.json({ error: "invalid" }, { status: 422, headers: H });
  if (p.data.email === who.email) return Response.json({ error: "not_yourself" }, { status: 409, headers: H });
  const rows = (await supabase().from("admins").select("email,role,active")).data ?? [];
  if (leavesNoOwner(envOwners(), rows, p.data.email, { remove: true })) return Response.json({ error: "last_owner" }, { status: 409, headers: H });
  const r = await supabase().from("admins").delete().eq("email", p.data.email);
  if (r.error) return Response.json({ error: "failed" }, { status: 500, headers: H });
  await logAdmin(who.email, "team removed", p.data.email);
  return Response.json({ ok: true }, { headers: H });
}

// The largest refund a manager may make, in rupees. Owners can refund any amount.
export async function PUT(req: Request) {
  const who = await requireAdmin(req, "team.manage");
  if (!who) return deny();
  const p = z.object({ managerRefundLimitRupees: z.number().int().min(0).max(10_000_000) }).strict().safeParse(await req.json().catch(() => null));
  if (!p.success || !supabaseConfigured()) return Response.json({ error: "invalid" }, { status: 422, headers: H });
  const r = await supabase().from("settings").upsert({ key: "roles", value: { managerRefundLimitRupees: p.data.managerRefundLimitRupees }, updated_at: new Date().toISOString() });
  if (r.error) return Response.json({ error: "failed" }, { status: 500, headers: H });
  await logAdmin(who.email, "refund limit", "managers", `₹${p.data.managerRefundLimitRupees}`);
  return Response.json({ ok: true }, { headers: H });
}
