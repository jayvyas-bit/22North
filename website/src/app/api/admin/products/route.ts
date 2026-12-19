import { z } from "zod";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "../../../../server/admin";
import { logAdmin } from "../../../../server/audit";
import { getCatalog, dropCatalogCache } from "../../../../server/catalog";
import { supabase, supabaseConfigured } from "../../../../server/supabase";
import { getSettings } from "../../../../server/settings";
import { ProductData, Slug } from "../../../../site/product-schema";
import { skuOf } from "../../../../site/sku";

export const dynamic = "force-dynamic";
const H = { "cache-control": "no-store" };
const deny = () => Response.json({ error: "forbidden" }, { status: 403, headers: H });
const done = () => { dropCatalogCache(); revalidatePath("/", "layout"); };
const num = (id: string) => Number(id.slice(1));

// A product must sit in a collection that exists, and its SKU (set or default) must be unique across the catalogue.
async function checkPlacement(id: string, d: { type: string; sku?: string }, all: Awaited<ReturnType<typeof getCatalog>>) {
  const cols = (await getSettings()).collections;
  if (!cols.some((c) => c.name === d.type)) return "unknown_collection";
  const mine = skuOf({ ...d, id }, cols);
  if (all.some((o) => o.id !== id && skuOf(o, cols) === mine)) return "sku_taken";
  return null;
}

// Every product, hidden ones included, with where it comes from: built in, built in but edited, or added here.
export async function GET(req: Request) {
  if (!(await requireAdmin(req, "products.manage"))) return deny();
  dropCatalogCache();
  const items = await getCatalog({ includeHidden: true });
  return Response.json({ items, canEdit: supabaseConfigured() }, { headers: H });
}

// Add a product.
export async function POST(req: Request) {
  const who = await requireAdmin(req, "products.manage");
  if (!who) return deny();
  const p = z.object({ slug: Slug, data: ProductData, active: z.boolean().default(true) }).strict().safeParse(await req.json().catch(() => null));
  if (!p.success || !supabaseConfigured()) return Response.json({ error: "invalid", detail: p.success ? "database_not_configured" : p.error.issues[0]?.message + " at " + p.error.issues[0]?.path.join(".") }, { status: 422, headers: H });
  dropCatalogCache();
  const all = await getCatalog({ includeHidden: true });
  if (all.some((d) => d.slug === p.data.slug)) return Response.json({ error: "slug_taken" }, { status: 409, headers: H });
  const id = "p" + (Math.max(0, ...all.map((d) => num(d.id))) + 1);
  const bad = await checkPlacement(id, p.data.data, all);
  if (bad) return Response.json({ error: bad }, { status: 409, headers: H });
  const { error } = await supabase().from("products").insert({ id, slug: p.data.slug, active: p.data.active, sort: num(id), data: p.data.data });
  if (error) return Response.json({ error: "failed" }, { status: 500, headers: H });
  await logAdmin(who.email, "product added", id, p.data.data.name);
  done();
  return Response.json({ ok: true, id }, { headers: H });
}

// Save changes to a product, or just show or hide it.
export async function PUT(req: Request) {
  const who = await requireAdmin(req, "products.manage");
  if (!who) return deny();
  const p = z.object({ id: z.string().regex(/^p\d+$/), data: ProductData.optional(), active: z.boolean().optional() }).strict().safeParse(await req.json().catch(() => null));
  if (!p.success || !supabaseConfigured()) return Response.json({ error: "invalid", detail: p.success ? "database_not_configured" : p.error.issues[0]?.message + " at " + p.error.issues[0]?.path.join(".") }, { status: 422, headers: H });
  dropCatalogCache();
  const cur = (await getCatalog({ includeHidden: true })).find((d) => d.id === p.data.id);
  if (!cur) return Response.json({ error: "not_found" }, { status: 404, headers: H });
  if (p.data.data) { const bad = await checkPlacement(cur.id, p.data.data, await getCatalog({ includeHidden: true })); if (bad) return Response.json({ error: bad }, { status: 409, headers: H }); }
  const { id: _i, slug: _s, active: _a, source: _o, sort: _t, ...base } = cur;
  const data = p.data.data ?? ProductData.parse({ ...base, notes: base.notes });
  const { error } = await supabase().from("products").upsert({ id: cur.id, slug: cur.slug, active: p.data.active ?? cur.active, sort: num(cur.id), data, updated_at: new Date().toISOString() });
  if (error) return Response.json({ error: "failed" }, { status: 500, headers: H });
  await logAdmin(who.email, p.data.data ? "product edited" : p.data.active ? "product shown" : "product hidden", cur.id, p.data.data?.name ?? cur.name);
  done();
  return Response.json({ ok: true }, { headers: H });
}

// Remove an added product, or put a built-in product back to how it was.
export async function DELETE(req: Request) {
  const who = await requireAdmin(req, "products.manage");
  if (!who) return deny();
  const p = z.object({ id: z.string().regex(/^p\d+$/) }).strict().safeParse(await req.json().catch(() => null));
  if (!p.success || !supabaseConfigured()) return Response.json({ error: "invalid" }, { status: 422, headers: H });
  const { error } = await supabase().from("products").delete().eq("id", p.data.id);
  if (error) return Response.json({ error: "failed" }, { status: 500, headers: H });
  await logAdmin(who.email, "product removed or reset", p.data.id);
  done();
  return Response.json({ ok: true }, { headers: H });
}
