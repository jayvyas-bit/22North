import { createClient, type SupabaseClient } from "@supabase/supabase-js";
// Anon-key client for sign-in only. It can read no table: RLS has no policies.
let c: SupabaseClient | null = null;
export function browserSupabase(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return null;
  return (c ??= createClient(url, key));
}
