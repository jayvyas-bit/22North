import "server-only";
import { supabase, supabaseConfigured } from "./supabase";
import { orders } from "./orders";
import { getCatalog, dropCatalogCache } from "./catalog";
import { getSettings } from "./settings";
import { hsnFor } from "./hsn";
import { skuOf } from "../site/sku";
import { buildCustomers, type OrderRow } from "./customers";
import { exportRows, toCsv, rupeesText } from "./product-csv";

export type BackupFile = { name: string; csv: string };
const money = (paise: number) => rupeesText(paise);

async function orderRows() {
  type R = { id: string; created_at: string; status: string; method: string; email: string; phone: string; name: string; city: string; state: string; pincode: string; subtotal: number; discount: number; shipping: number; cod: number; total: number; coupon: string; tracking: string; items: string };
  const out: R[] = [];
  if (!supabaseConfigured()) {
    for (const o of await orders.list(5000)) out.push({ id: o.id, created_at: o.createdAt, status: o.status, method: o.method, email: o.email, phone: "", name: o.name ?? "", city: o.city ?? "", state: "", pincode: o.pincode ?? "", subtotal: o.subtotalPaise, discount: o.discountPaise ?? 0, shipping: o.shippingPaise, cod: o.codFeePaise, total: o.totalPaise, coupon: o.couponCode ?? "", tracking: o.trackingRef ?? "", items: o.lines.map((l) => `${l.name}${l.option ? ` (${l.option})` : ""} x ${l.qty}`).join("; ") });
    return out;
  }
  for (let from = 0; from < 20_000; from += 1000) {
    const r = await supabase().from("orders").select("id,created_at,status,method,email,phone,ship_name,ship_city,ship_state,ship_pincode,subtotal_paise,discount_paise,shipping_paise,cod_fee_paise,total_paise,coupon_code,tracking_ref").order("created_at", { ascending: false }).range(from, from + 999);
    if (r.error) throw new Error("orders: " + r.error.message);
    const ids = (r.data ?? []).map((x) => x.id);
    const lines = ids.length ? await supabase().from("order_lines").select("order_id,name,option,qty").in("order_id", ids) : { data: [] as { order_id: string; name: string; option: string; qty: number }[] };
    const by = new Map<string, string[]>();
    for (const l of lines.data ?? []) by.set(l.order_id, [...(by.get(l.order_id) ?? []), `${l.name}${l.option ? ` (${l.option})` : ""} x ${l.qty}`]);
    for (const x of r.data ?? []) out.push({ id: x.id, created_at: x.created_at, status: x.status, method: x.method, email: x.email, phone: x.phone, name: x.ship_name, city: x.ship_city, state: x.ship_state, pincode: x.ship_pincode, subtotal: x.subtotal_paise, discount: x.discount_paise ?? 0, shipping: x.shipping_paise, cod: x.cod_fee_paise, total: x.total_paise, coupon: x.coupon_code ?? "", tracking: x.tracking_ref ?? "", items: (by.get(x.id) ?? []).join("; ") });
    if ((r.data?.length ?? 0) < 1000) break;
  }
  return out;
}

/** Orders, customers, products and coupons as CSV files (rupees in the files). Contains personal data: owner only. */
export async function buildBackup(): Promise<BackupFile[]> {
  const o = await orderRows();
  const ordersCsv = toCsv([["order_id", "placed_at", "status", "payment", "email", "phone", "name", "city", "state", "pincode", "items", "goods_rupees", "discount_rupees", "delivery_rupees", "cod_fee_rupees", "total_rupees", "coupon", "tracking"],
    ...o.map((x) => [x.id, x.created_at, x.status, x.method, x.email, x.phone, x.name, x.city, x.state, x.pincode, x.items, money(x.subtotal), money(x.discount), money(x.shipping), money(x.cod), money(x.total), x.coupon, x.tracking])]);
  const rows: OrderRow[] = o.map((x) => ({ email: x.email, status: x.status, method: x.method, totalPaise: x.total, createdAt: x.created_at, name: x.name, phone: x.phone, city: x.city, state: x.state }));
  const customersCsv = toCsv([["email", "name", "phone", "city", "state", "orders", "paid_orders", "spent_rupees", "first_order", "last_order", "segment"],
    ...buildCustomers(rows).map((c) => [c.email, c.name, c.phone, c.city, c.state, c.orders, c.sales, money(c.spentPaise), c.first, c.last, c.segment])]);

  dropCatalogCache();
  const [cat, cfg] = [await getCatalog({ includeHidden: true }), await getSettings()];
  const stock = new Map<string, number>(); let costs: Map<string, number> | null = null;
  let coupons: Record<string, unknown>[] = [];
  if (supabaseConfigured()) {
    for (const r of (await supabase().from("inventory").select("line_key,on_hand")).data ?? []) stock.set(r.line_key, r.on_hand);
    const c = await supabase().from("product_costs").select("line_key,cost_paise");
    if (!c.error) costs = new Map((c.data ?? []).map((r) => [r.line_key as string, r.cost_paise as number]));
    coupons = (await supabase().from("coupons").select("*").order("created_at", { ascending: false })).data ?? [];
  }
  const productsCsv = toCsv(exportRows({
    products: cat.map((d) => ({ id: d.id, slug: d.slug, name: d.name, type: d.type, sku: skuOf(d, cfg.collections), price: d.price, scentPrices: d.scentPrices, active: d.active, scents: d.scents })),
    fragrances: cfg.fragrances.map((f) => f.name), collections: cfg.collections.map((c) => c.name), stock, costs, hasCost: costs !== null,
  } as Parameters<typeof exportRows>[0], hsnFor));
  const couponsCsv = toCsv([["code", "kind", "value", "min_order_rupees", "max_uses", "used", "expires_at", "active"],
    ...coupons.map((c) => [c.code, c.kind, c.value, c.min_subtotal_rupees, c.max_uses ?? "", c.used, c.expires_at ?? "", c.active ? "yes" : "no"])]);
  return [{ name: "orders.csv", csv: ordersCsv }, { name: "customers.csv", csv: customersCsv }, { name: "products.csv", csv: productsCsv }, { name: "coupons.csv", csv: couponsCsv }];
}
