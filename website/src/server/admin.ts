import "server-only";
import { supabase, supabaseConfigured } from "./supabase";

export type AdminWho = { email: string; role: "owner" | "staff" };
const list = (v?: string) => (v ?? "").split(",").map((x) => x.trim().toLowerCase()).filter(Boolean);

// Verifies the caller's Supabase access token, then checks the email. ADMIN_EMAILS are owners and can do everything.
// STAFF_EMAILS are helpers: they only get the routes that call requireAdmin(req, "staff") (orders, stock, messages, returns, reviews). Every other route is owner-only by default.
// Checked in every admin route, not in middleware.
export async function requireAdmin(req: Request, allow: "owner" | "staff" = "owner"): Promise<AdminWho | null> {
  if (!supabaseConfigured()) return null;
  const token = /^Bearer (.+)$/.exec(req.headers.get("authorization") ?? "")?.[1];
  if (!token) return null;
  const { data, error } = await supabase().auth.getUser(token);
  const email = data?.user?.email?.toLowerCase();
  if (error || !email || !data.user?.email_confirmed_at) return null;
  if (list(process.env.ADMIN_EMAILS).includes(email)) return { email, role: "owner" };
  if (allow === "staff" && list(process.env.STAFF_EMAILS).includes(email)) return { email, role: "staff" };
  return null;
}
