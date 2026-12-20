import "server-only";
import { DEFAULT_SETTINGS, ShopSettingsSchema, withCostDefaults, type ShopSettings } from "../site/shop-settings";
import { supabase, supabaseConfigured } from "./supabase";

let cache: { at: number; v: ShopSettings } | null = null;
export const dropSettingsCache = () => { cache = null; };

// Saved settings, or the defaults if nothing is saved or the database is unreachable.
export async function getSettings(): Promise<ShopSettings> {
  if (cache && Date.now() - cache.at < 20_000) return cache.v;
  let v = DEFAULT_SETTINGS;
  if (supabaseConfigured()) {
    const { data, error } = await supabase().from("settings").select("value").eq("key", "shop").maybeSingle();
    if (error) console.error("settings load failed", error.message);
    const p = ShopSettingsSchema.safeParse(data?.value);
    if (p.success) v = { ...withCostDefaults(p.data), fragrances: p.data.fragrances ?? DEFAULT_SETTINGS.fragrances, collections: p.data.collections ?? DEFAULT_SETTINGS.collections };
  }
  cache = { at: Date.now(), v };
  return v;
}
