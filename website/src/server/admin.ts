import "server-only";
import { supabase, supabaseConfigured } from "./supabase";
import { can, normalizeRole, DEFAULT_MANAGER_REFUND_LIMIT_PAISE, type Role } from "./permissions";

export type AdminWho = { email: string; role: Role };
const list = (v?: string) => (v ?? "").split(",").map((x) => x.trim().toLowerCase()).filter(Boolean);

// Verifies the caller's Supabase access token, then checks the email. ADMIN_EMAILS are owners and can do everything.
// STAFF_EMAILS (legacy env list) get the old "staff" role. Others get the role chosen in Admin > Team (owner, manager, packer, support).
// `allow` is a named permission from permissions.ts, e.g. requireAdmin(req, "orders.ship"). Unknown names are owner/manager only.
// Legacy values: "owner" (owners only, the default) and "staff" (any signed-in admin; prefer a named permission).
// Checked in every admin route, not in middleware.
export async function requireAdmin(req: Request, allow: string = "owner"): Promise<AdminWho | null> {
  const st = await adminStatus(req);
  if (!st.who || st.mfaBlocked) return null;
  if (allow === "staff") return st.who;
  if (allow === "owner") return st.who.role === "owner" ? st.who : null;
  return can(st.who.role, allow) ? st.who : null;
}

/** Largest refund a manager may make, in paise. Set in Admin > Team; falls back to the default if nothing is saved or the table is missing. */
export async function managerRefundLimit(): Promise<number> {
  if (!supabaseConfigured()) return DEFAULT_MANAGER_REFUND_LIMIT_PAISE;
  try {
    const r = await supabase().from("settings").select("value").eq("key", "roles").maybeSingle();
    const v = Number(r.data?.value?.managerRefundLimitRupees);
    return Number.isFinite(v) && v >= 0 ? Math.round(v * 100) : DEFAULT_MANAGER_REFUND_LIMIT_PAISE;
  } catch { return DEFAULT_MANAGER_REFUND_LIMIT_PAISE; }
}

// ADMIN_REQUIRE_MFA=1 makes the authenticator app mandatory: a password-only session (aal1) is refused everywhere.
const aalOf = (token: string) => { try { return JSON.parse(Buffer.from(token.split(".")[1] ?? "", "base64url").toString()).aal as string | undefined; } catch { return undefined; } };

/** Who the caller is, and whether the second step is still missing. The token is verified by Supabase before anything else is trusted. */
export async function adminStatus(req: Request): Promise<{ who: AdminWho | null; mfaBlocked: boolean }> {
  const none = { who: null, mfaBlocked: false };
  if (!supabaseConfigured()) return none;
  const token = /^Bearer (.+)$/.exec(req.headers.get("authorization") ?? "")?.[1];
  if (!token) return none;
  const hit = seen.get(token);
  if (hit && hit.until > Date.now()) return hit.v;
  const v = await lookup(token);
  if (seen.size > 200) seen.clear();
  if (v.who) seen.set(token, { until: Date.now() + 20_000, v }); // only successes are cached; a removed admin is out within 20 seconds
  return v;
}

// Every admin click used to cost two network round trips (verify the login, read the team table). Cached briefly per token.
const seen = new Map<string, { until: number; v: { who: AdminWho | null; mfaBlocked: boolean } }>();
async function lookup(token: string): Promise<{ who: AdminWho | null; mfaBlocked: boolean }> {
  const none = { who: null, mfaBlocked: false };
  const { data, error } = await supabase().auth.getUser(token);
  const email = data?.user?.email?.toLowerCase();
  if (error || !email || !data.user?.email_confirmed_at) return none;
  let who: AdminWho | null = list(process.env.ADMIN_EMAILS).includes(email) ? { email, role: "owner" } : null;
  if (!who) {
    const r = await supabase().from("admins").select("role,active").eq("email", email).maybeSingle();
    if (r.data?.active) who = { email, role: normalizeRole(r.data.role) };
    else if (list(process.env.STAFF_EMAILS).includes(email)) who = { email, role: "staff" }; // legacy env list
  }
  if (!who) return none;
  return { who, mfaBlocked: process.env.ADMIN_REQUIRE_MFA === "1" && aalOf(token) !== "aal2" };
}
