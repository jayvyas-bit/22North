import "server-only";
import type { Priced } from "./pricing";
import { getSettings } from "./settings";
import { supabase, supabaseConfigured } from "./supabase";
import { bagToken } from "./carts";
import { starsEarnedPaise } from "../site/stars-rule";
import type { Bag } from "./email-layout";

/** Everything a cart reminder shows, from a priced bag: variants, prices, links, free-shipping gap, Rituals earned, and low stock only where it is true. */
export async function bagOf(priced: Priced, email: string, siteUrl: string): Promise<Bag> {
  const cfg = await getSettings().catch(() => null);
  let left: Record<string, number> = {};
  if (supabaseConfigured()) {
    const keys = priced.lines.map((l) => l.key);
    const { data } = await supabase().from("inventory").select("line_key,on_hand").in("line_key", keys);
    left = Object.fromEntries((data ?? []).map((r: { line_key: string; on_hand: number }) => [r.line_key, r.on_hand]));
  }
  const lowStock = priced.lines.filter((l) => left[l.key] !== undefined && left[l.key] > 0 && left[l.key] <= 5).map((l) => `Only ${left[l.key]} left of ${l.name}.`);
  return {
    lines: priced.lines.map((l) => ({ name: l.name, qty: l.qty, option: l.option || undefined, slug: l.slug, unitPaise: l.unitPaise })),
    freeAtPaise: cfg ? cfg.freeShippingRupees * 100 : undefined,
    earnPaise: starsEarnedPaise(priced.subtotalPaise, priced.discountPaise),
    restoreUrl: `${siteUrl}/checkout?bag=${encodeURIComponent(email)}.${bagToken(email)}`,
    lowStock,
  };
}
