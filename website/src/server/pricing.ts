import "server-only";
import { DETAILS } from "../site/product-data";

// Every amount is an integer number of paise. Prices come from the catalogue here, never from the browser.
// SHIPPING and COD_FEE are placeholders until the courier and payment provider are chosen.
export const FREE_SHIPPING_PAISE = 599_00;
export const SHIPPING_PAISE = 49_00;
export const COD_FEE_PAISE = 40_00;
export const MAX_QTY = 20;

export type Method = "online" | "cod";
export type PricedLine = { key: string; productId: string; slug: string; name: string; option: string; qty: number; unitPaise: number; linePaise: number };
export type Priced = { lines: PricedLine[]; subtotalPaise: number; shippingPaise: number; codFeePaise: number; totalPaise: number };

export function priceCart(items: { key: string; qty: number }[], method: Method): Priced | { error: string } {
  if (items.length === 0) return { error: "empty_cart" };
  const merged = new Map<string, number>();
  for (const it of items) merged.set(it.key, (merged.get(it.key) ?? 0) + it.qty);
  const lines: PricedLine[] = [];
  for (const [key, qty] of merged) {
    const m = /^(p\d+)-(\d+)-0$/.exec(key);
    const d = m && DETAILS.find((x) => x.id === m[1]);
    if (!m || !d) return { error: "unknown_item" };
    const scent = Number(m[2]);
    if (d.scents.length ? !d.scents.includes(scent) : scent !== 0) return { error: "unknown_option" };
    if (!Number.isInteger(qty) || qty < 1 || qty > MAX_QTY) return { error: "bad_quantity" };
    const unitPaise = d.price * 100;
    lines.push({ key, productId: d.id, slug: d.slug, name: d.name, option: String(scent), qty, unitPaise, linePaise: unitPaise * qty });
  }
  const subtotalPaise = lines.reduce((n, l) => n + l.linePaise, 0);
  const shippingPaise = subtotalPaise >= FREE_SHIPPING_PAISE ? 0 : SHIPPING_PAISE;
  const codFeePaise = method === "cod" ? COD_FEE_PAISE : 0;
  return { lines, subtotalPaise, shippingPaise, codFeePaise, totalPaise: subtotalPaise + shippingPaise + codFeePaise };
}
