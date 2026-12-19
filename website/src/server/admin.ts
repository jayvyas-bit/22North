import "server-only";
import { supabase, supabaseConfigured } from "./supabase";

export type AdminWho = { email: string; role: "owner" | "staff" };
const list = (v?: string) => (v ?? "").split(",").map((x) => x.trim().toLowerCase()).filter(Boolean);

// Verifies the caller's Supabase access token, then checks the email. ADMIN_EMAILS are owners and can do everything.
// STAFF_EMAILS are helpers: they only get the routes that call requireAdmin(req, "staff") (orders, stock, messages, returns, reviews). Every other route is owner-only by default.
// Checked in every admin route, not in middleware.
export async function requireAdmin(req: Request, allow: "owner" | "staff" = "owner"): Promise<AdminWho | null> {
  const st = await adminStatus(req);
  if (!st.who || st.mfaBlocked) return null;
  return allow === "staff" || st.who.role === "owner" ? st.who : null;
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
    if (r.data?.active) who = { email, role: r.data.role === "owner" ? "owner" : "staff" };
    else if (list(process.env.STAFF_EMAILS).includes(email)) who = { email, role: "staff" }; // legacy env list
  }
  if (!who) return none;
  return { who, mfaBlocked: process.env.ADMIN_REQUIRE_MFA === "1" && aalOf(token) !== "aal2" };
}
