import "server-only";
import { supabase, supabaseConfigured } from "./supabase";

// Verifies the caller's Supabase access token, then checks the email against ADMIN_EMAILS. Checked in every admin route, not in middleware.
export async function requireAdmin(req: Request): Promise<{ email: string } | null> {
  if (!supabaseConfigured()) return null;
  const token = /^Bearer (.+)$/.exec(req.headers.get("authorization") ?? "")?.[1];
  if (!token) return null;
  const { data, error } = await supabase().auth.getUser(token);
  const email = data?.user?.email?.toLowerCase();
  if (error || !email || !data.user?.email_confirmed_at) return null;
  const allow = (process.env.ADMIN_EMAILS ?? "").split(",").map((x) => x.trim().toLowerCase()).filter(Boolean);
  return allow.includes(email) ? { email } : null;
}
