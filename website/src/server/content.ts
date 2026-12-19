import "server-only";
import { DEFAULT_CONTENT, resolveContent, type Resolved } from "../site/content-schema";
import { supabase, supabaseConfigured } from "./supabase";

let cache: { at: number; v: Resolved } | null = null;
export const dropContentCache = () => { cache = null; };

// The owner's wording (announcement, FAQ, policy text, homepage headline), or the built-in wording if nothing is saved,
// the migration has not been run, or the database is unreachable. Never throws.
export async function getContent(): Promise<Resolved> {
  if (cache && Date.now() - cache.at < 20_000) return cache.v;
  let v = DEFAULT_CONTENT;
  if (supabaseConfigured()) {
    try {
      const { data, error } = await supabase().from("site_content").select("value").eq("key", "site").maybeSingle();
      if (!error) v = resolveContent(data?.value);
      else if (!/site_content/.test(error.message)) console.error("content load failed", error.message); // a missing table just means the migration is not run yet
    } catch (e) { console.error("content load failed", e instanceof Error ? e.message : e); }
  }
  cache = { at: Date.now(), v };
  return v;
}
