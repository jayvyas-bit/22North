import "server-only";
import { getCatalog } from "./catalog";
import { shippingRatePaise } from "./zones";
import { liveShippingPaise } from "./live-shipping";
import { getSettings } from "./settings";
import { DEFAULT_SETTINGS } from "../site/shop-settings";
import { discountPaise, eligibleBase, type Coupon } from "./coupons";
import { prepaidDiscountPaise } from "../site/prepaid";
import { priceFor } from "../site/product-data";
import { bundleSaving, bundleEligible } from "../site/bundle";

// Every amount is an integer number of paise. Prices come from the catalogue here, never from the browser.
// Shipping depends on the delivery zone (see zones.ts). COD_FEE is a placeholder until the payment provider is final.
// Defaults only; the live values come from getSettings().
export const FREE_SHIPPING_PAISE = DEFAULT_SETTINGS.freeShippingRupees * 100;
export const COD_FEE_PAISE = DEFAULT_SETTINGS.codFeeRupees * 100;
export const MAX_QTY = 20;

export type Method = "online" | "cod";
export type PricedLine = { key: string; productId: string; slug: string; name: string; option: string; qty: number; unitPaise: number; linePaise: number };
export type Priced = { lines: PricedLine[]; subtotalPaise: number; discountPaise: number; couponCode?: string; shippingPaise: number; codFeePaise: number; totalPaise: number };

export async function priceCart(items: { key: string; qty: number; bundle?: boolean }[], method: Method, pincode?: string, coupon?: Coupon, opts?: { prepaid?: boolean }): Promise<Priced | { error: string }> {
  const [DETAILS, cfg] = [await getCatalog(), await getSettings()]; // visible products only, with any edits made in the admin
  if (items.length === 0) return { error: "empty_cart" };
  const merged = new Map<string, number>(), bundled = new Set<string>();
  for (const it of items) { merged.set(it.key, (merged.get(it.key) ?? 0) + it.qty); if (it.bundle) bundled.add(it.key); }
  const lines: PricedLine[] = [], types = new Map<string, string>();
  for (const [key, qty] of merged) {
    const m = /^(p\d+)-(\d+)-0$/.exec(key);
    const d = m && DETAILS.find((x) => x.id === m[1]);
    if (!m || !d) return { error: "unknown_item" };
    const scent = Number(m[2]);
    if (d.scents.length ? !d.scents.includes(scent) : scent !== 0) return { error: "unknown_option" };
    if (!Number.isInteger(qty) || qty < 1 || qty > MAX_QTY) return { error: "bad_quantity" };
    const unitPaise = priceFor(d, scent) * 100; // this fragrance's own price when it has one
    types.set(key, d.type);
    lines.push({ key, productId: d.id, slug: d.slug, name: d.name, option: d.scents.length ? (cfg.fragrances[scent]?.name ?? "") : "", qty, unitPaise, linePaise: unitPaise * qty });
  }
  const subtotalPaise = lines.reduce((n, l) => n + l.linePaise, 0);
  // Bundle saving: 5% off ONE unit of an add-on flagged as a bundle, only while a paired product is in the bag.
  // A discount code replaces it (the two never stack).
  const bundleDiscount = lines.reduce((n, l) => bundled.has(l.key) && bundleEligible(types.get(l.key)!, lines.filter((o) => o.key !== l.key).map((o) => types.get(o.key)!)) ? n + bundleSaving(l.unitPaise / 100) * 100 : n, 0);
  // A code may be limited to some products or collections: only those lines are discounted.
  const eligible = coupon ? eligibleBase(coupon, lines.map((l) => ({ productId: l.productId, type: types.get(l.key)!, linePaise: l.linePaise }))) : 0;
  const baseDiscount = coupon ? discountPaise(coupon, subtotalPaise, eligible) : bundleDiscount;
  // Online-payment saving: only when asked for (checkout), only for online payment, and never together with a code or North Rituals, which arrive as a coupon.
  const prepaid = opts?.prepaid && method === "online" && !coupon ? prepaidDiscountPaise(cfg, subtotalPaise - baseDiscount) : 0;
  const discount = baseDiscount + prepaid;
  // A free-shipping code works when the minimum is met and (if it is limited to products) one of them is in the bag.
  // Free shipping is judged on the basket before the discount, so a code never makes delivery cost more.
  // Otherwise the cheapest courier's live price for this parcel and pincode; the zone price is the fallback when no courier answers.
  const baseShipping = subtotalPaise >= cfg.freeShippingRupees * 100 ? 0 : ((await liveShippingPaise(lines, pincode)) ?? shippingRatePaise(pincode, cfg.zoneRupees));
  const freeShip = coupon?.kind === "shipping" && subtotalPaise >= coupon.minSubtotalPaise && eligible > 0 && baseShipping > 0; // nothing to waive otherwise, so no use is spent
  const shippingPaise = freeShip ? 0 : baseShipping;
  if (method === "cod" && (!cfg.codEnabled || (cfg.codMaxRupees > 0 && subtotalPaise - discount > cfg.codMaxRupees * 100))) return { error: "cod_unavailable" };
  const codFeePaise = method === "cod" ? cfg.codFeeRupees * 100 : 0;
  return { lines, subtotalPaise, discountPaise: discount, couponCode: discount || freeShip ? coupon?.code : undefined, shippingPaise, codFeePaise, totalPaise: subtotalPaise - discount + shippingPaise + codFeePaise };
}
