import "server-only";
import { DETAILS, type Detail } from "../site/product-data";
import { ProductData } from "../site/product-schema";
import { supabase, supabaseConfigured } from "./supabase";

export type CatalogItem = Detail & { active: boolean; source: "code" | "edited" | "custom"; sort: number };
const toDetail = (id: string, slug: string, d: z.infer<typeof ProductData>): Detail => ({
  id, slug, ...d, notes: d.notes as Detail["notes"], story: d.story as [string, string],
  specs: d.specs as [string, string][], burn: d.burn as [string, string], care: d.care as [string, string],
});
import type { z } from "zod";

let cache: { at: number; items: CatalogItem[] } | null = null;
export const dropCatalogCache = () => { cache = null; };

// The code catalogue is the starting point. A row in `products` replaces the product with the same id, or adds a new one.
async function load(): Promise<CatalogItem[]> {
  const base: CatalogItem[] = DETAILS.map((d, i) => ({ ...d, active: true, source: "code", sort: i }));
  if (!supabaseConfigured()) return base;
  const { data, error } = await supabase().from("products").select("id, slug, active, sort, data").order("sort", { ascending: true });
  if (error || !data) { console.error("catalog load failed", error?.message); return base; }
  const out = new Map(base.map((b) => [b.id, b]));
  for (const row of data) {
    const p = ProductData.safeParse(row.data);
    if (!p.success) { console.error("bad product row", row.id); continue; }
    const was = out.get(row.id);
    out.set(row.id, { ...toDetail(row.id, was?.slug ?? row.slug, p.data), active: row.active, source: was ? "edited" : "custom", sort: was ? was.sort : 1000 + row.sort });
  }
  return [...out.values()].sort((a, b) => a.sort - b.sort);
}

export async function getCatalog(opts: { includeHidden?: boolean } = {}): Promise<CatalogItem[]> {
  if (!cache || Date.now() - cache.at > 20_000) cache = { at: Date.now(), items: await load() };
  return opts.includeHidden ? cache.items : cache.items.filter((i) => i.active);
}
export const publicCatalog = async (): Promise<Detail[]> => (await getCatalog()).map(({ active: _a, source: _s, sort: _o, ...d }) => d);
