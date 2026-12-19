import { z } from "zod";
import { requireAdmin } from "../../../../server/admin";
import { logAdmin } from "../../../../server/audit";
import { getCatalog, dropCatalogCache } from "../../../../server/catalog";
import { getSettings } from "../../../../server/settings";
import { hsnFor } from "../../../../server/hsn";
import { supabase, supabaseConfigured } from "../../../../server/supabase";
import { ProductData } from "../../../../site/product-schema";
import { skuOf } from "../../../../site/sku";
import { exportRows, toCsv, readTable, planImport, planStock, type Ctx, type Op } from "../../../../server/product-csv";
import { POST as addProduct, PUT as editProduct } from "../products/route";
import { PATCH as setStock } from "../inventory/route";

// Spreadsheet import and export of products. Changes go through the same code as the Products and Inventory screens
// (price and status through the product route, stock through the inventory route so stock history stays right).
// Nothing is ever deleted here.
export const dynamic = "force-dynamic";
export const maxDuration = 60;
const H = { "cache-control": "no-store" };
const deny = () => Response.json({ error: "forbidden" }, { status: 403, headers: H });
const PER_CALL = 60; // the screen calls again until nothing is left, so a big file never hits a time limit

async function context(): Promise<Ctx & { hasCost: boolean }> {
  dropCatalogCache();
  const [cat, cfg] = [await getCatalog({ includeHidden: true }), await getSettings()];
  const stock = new Map<string, number>();
  let costs: Map<string, number> | null = null;
  if (supabaseConfigured()) {
    const inv = await supabase().from("inventory").select("line_key,on_hand");
    for (const r of inv.data ?? []) stock.set(r.line_key, r.on_hand);
    const c = await supabase().from("product_costs").select("line_key,cost_paise");
    if (!c.error) costs = new Map((c.data ?? []).map((r) => [r.line_key as string, r.cost_paise as number])); // error = the finance migration is not run: no cost column
  }
  return {
    products: cat.map((d) => ({ id: d.id, slug: d.slug, name: d.name, type: d.type, sku: skuOf(d, cfg.collections), price: d.price, active: d.active, scents: d.scents })),
    fragrances: cfg.fragrances.map((f) => f.name), collections: cfg.collections.map((c) => c.name), stock, costs, hasCost: costs !== null,
  };
}

export async function GET(req: Request) {
  if (!(await requireAdmin(req))) return deny();
  const ctx = await context();
  const rows = exportRows(ctx, hsnFor);
  return Response.json({ csv: toCsv(rows), count: rows.length - 1, hasCost: ctx.hasCost, canEdit: supabaseConfigured() }, { headers: H });
}

const Body = z.object({ mode: z.enum(["import", "stock"]), csv: z.string().max(1_500_000), apply: z.boolean().default(false) }).strict();

export async function POST(req: Request) {
  const who = await requireAdmin(req);
  if (!who) return deny();
  const p = Body.safeParse(await req.json().catch(() => null));
  if (!p.success) return Response.json({ error: "invalid" }, { status: 422, headers: H });
  const t = p.data.mode === "stock" ? readTable(p.data.csv, [["quantity", "sku"], ["quantity", "option_key"], ["stock", "sku"], ["stock", "option_key"]]) : readTable(p.data.csv, [["slug", "price_rupees"], ["slug", "stock"], ["slug", "status"], ["slug", "name", "collection"]]);
  if (t.error) return Response.json({ error: "bad_file", message: t.error }, { status: 422, headers: H });
  const ctx = await context(), plan = (p.data.mode === "stock" ? planStock : planImport)(t.rows, ctx);
  if (!p.data.apply) return Response.json({ plan, hasCost: ctx.hasCost, canEdit: supabaseConfigured() }, { headers: H });
  if (!supabaseConfigured()) return Response.json({ error: "no_database" }, { status: 422, headers: H });

  const call = (path: string, method: string, body: unknown, fn: (r: Request) => Promise<Response>) =>
    fn(new Request(new URL(path, req.url), { method, headers: { authorization: req.headers.get("authorization") ?? "", "content-type": "application/json" }, body: JSON.stringify(body) }));
  const failed: { label: string; reason: string }[] = [];
  let applied = 0, created = 0, stockSet = 0, costSet = 0, edited = 0;
  const setCost = async (key: string, paise: number) => { const r = await supabase().from("product_costs").upsert({ line_key: key, cost_paise: paise, updated_at: new Date().toISOString() }); return !r.error; };
  const stockOp = async (key: string, onHand: number | null, label: string) => {
    const r = await call("/api/admin/inventory", "PATCH", { key, onHand, reason: "Stock count" }, setStock);
    if (!r.ok) { failed.push({ label, reason: "stock not saved" }); return false; }
    stockSet++; return true;
  };
  const batch: Op[] = plan.ops.slice(0, PER_CALL);
  for (const op of batch) {
    if (op.kind === "product") {
      const cur = (await getCatalog({ includeHidden: true })).find((d) => d.id === op.id);
      if (!cur) { failed.push({ label: op.label, reason: "not found" }); continue; }
      const { id: _i, slug: _s, active: _a, source: _o, sort: _t, ...base } = cur;
      const body: { id: string; data?: unknown; active?: boolean } = { id: op.id };
      if (op.price !== undefined) body.data = ProductData.parse({ ...base, price: op.price });
      if (op.active !== undefined) body.active = op.active;
      const r = await call("/api/admin/products", "PUT", body, editProduct);
      if (r.ok) { edited++; applied++; } else failed.push({ label: op.label, reason: "product not saved" });
    } else if (op.kind === "stock") { if (await stockOp(op.key, op.onHand, op.label)) applied++; }
    else if (op.kind === "cost") { if (await setCost(op.key, op.paise)) { costSet++; applied++; } else failed.push({ label: op.label, reason: "cost not saved" }); }
    else {
      const r = await call("/api/admin/products", "POST", { slug: op.slug, data: op.data, active: false }, addProduct);
      const j = await r.json().catch(() => ({})) as { id?: string; error?: string };
      if (!r.ok || !j.id) { failed.push({ label: op.label, reason: j.error === "sku_taken" ? "SKU already used" : "product not created" }); continue; }
      created++; applied++;
      for (const o of op.options) {
        const key = `${j.id}-${o.scent}-0`;
        if (o.stock !== undefined) await stockOp(key, o.stock, op.label);
        if (o.costPaise !== undefined && (await setCost(key, o.costPaise))) costSet++;
      }
    }
  }
  dropCatalogCache();
  const remaining = plan.ops.length - batch.length; // not yet tried; the screen asks again until none are left
  if (applied || failed.length) await logAdmin(who.email, p.data.mode === "stock" ? "stock import" : "product import", "", `created ${created}, products changed ${edited}, stock set ${stockSet}, costs set ${costSet}${failed.length ? `, ${failed.length} failed` : ""}`);
  return Response.json({ ok: true, applied, created, edited, stockSet, costSet, failed, remaining }, { headers: H });
}
