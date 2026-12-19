import "server-only";
import { supabase, supabaseConfigured } from "./supabase";

// Who changed what, shown in Admin > Activity. Never throws: a logging failure must not block the change itself.
export async function logAdmin(email: string, action: string, target = "", detail = "") {
  if (!supabaseConfigured()) return;
  try {
    // supabase-js returns the failure instead of throwing it, so it has to be checked or a failed log vanishes silently.
    const { error } = await supabase().from("admin_log").insert({ admin_email: email, action: action.slice(0, 60), target: target.slice(0, 80), detail: detail.slice(0, 300) });
    if (error) console.error("audit log failed", JSON.stringify({ email, action, target, detail }), error.message);
  } catch (e) { console.error("audit log failed", JSON.stringify({ email, action, target, detail }), e instanceof Error ? e.message : e); }
}
