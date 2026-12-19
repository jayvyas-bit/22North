import "server-only";
import { supabase, supabaseConfigured } from "./supabase";

export type Coupon = {
  code: string; kind: "percent" | "flat" | "gift" | "shipping"; value: number; minSubtotalPaise: number; // gift: value is the card balance in paise; shipping: value is unused
  maxDiscountPaise?: number;          // cap for percent codes
  productIds?: string[];              // only these products count towards the discount (empty/absent = everything)
  collections?: string[];             // ...or products in these collections (a product's type is its collection's name)
};
export const CODE = /^[A-Z0-9_-]{3,24}$/;

/** What a code takes off. `eligiblePaise` is the part of the basket the code applies to (default: all of it). The minimum order is judged on the whole basket. */
export function discountPaise(c: Coupon, subtotalPaise: number, eligiblePaise: number = subtotalPaise): number {
  if (subtotalPaise < c.minSubtotalPaise || c.kind === "shipping") return 0;
  const base = Math.max(0, Math.min(eligiblePaise, subtotalPaise));
  if (c.kind === "gift") return Math.max(0, Math.min(c.value, subtotalPaise));
  let d = c.kind === "percent" ? Math.round((base * c.value) / 100) : c.value * 100;
  if (c.kind === "percent" && c.maxDiscountPaise && c.maxDiscountPaise > 0) d = Math.min(d, c.maxDiscountPaise);
  return Math.max(0, Math.min(d, base));
}
/** True when the code is limited to some products or collections. */
export const hasScope = (c: Coupon) => !!(c.productIds?.length || c.collections?.length);
/** Basket value the code applies to. `lines` carry the product id and collection name of each line. */
export function eligibleBase(c: Coupon, lines: { productId: string; type: string; linePaise: number }[]): number {
  if (!hasScope(c)) return lines.reduce((n, l) => n + l.linePaise, 0);
  return lines.reduce((n, l) => (c.productIds?.includes(l.productId) || c.collections?.includes(l.type) ? n + l.linePaise : n), 0);
}

export type CouponRow = { code: string; kind: "percent" | "flat" | "shipping"; value: number; min_subtotal_rupees: number; max_uses: number | null; used: number; expires_at: string | null; active: boolean;
  starts_at?: string | null; first_order_only?: boolean | null; once_per_customer?: boolean | null; max_discount_rupees?: number | null; product_ids?: string[] | null; collections?: string[] | null };
export type CouponHistory = { ordersByEmail: number; usesByEmail: number }; // earlier (not cancelled) orders from this email, and how many of them used this code

/** Pure rule check for one coupon row. Rows from before the 0021 migration have none of the new fields and behave as before. */
export function checkCouponRow(row: CouponRow, subtotalPaise: number, now: Date = new Date(), hist?: CouponHistory): Coupon | { error: "invalid" | "min_not_met"; minRupees?: number; reason?: string } {
  if (!row.active) return { error: "invalid", reason: "off" };
  if (row.expires_at && new Date(row.expires_at) <= now) return { error: "invalid", reason: "ended" };
  if (row.starts_at && new Date(row.starts_at) > now) return { error: "invalid", reason: "not_started" };
  if (row.max_uses !== null && row.used >= row.max_uses) return { error: "invalid", reason: "used_up" };
  if (hist && row.first_order_only && hist.ordersByEmail > 0) return { error: "invalid", reason: "first_order_only" };
  if (hist && row.once_per_customer && hist.usesByEmail > 0) return { error: "invalid", reason: "already_used" };
  if (subtotalPaise < row.min_subtotal_rupees * 100) return { error: "min_not_met", minRupees: row.min_subtotal_rupees };
  return {
    code: row.code, kind: row.kind, value: row.value, minSubtotalPaise: row.min_subtotal_rupees * 100,
    ...(row.max_discount_rupees ? { maxDiscountPaise: row.max_discount_rupees * 100 } : {}),
    ...(row.product_ids?.length ? { productIds: row.product_ids } : {}), ...(row.collections?.length ? { collections: row.collections } : {}),
  };
}

const likeEscape = (s: string) => s.replace(/[\\%_]/g, "\\$&");
// Returns the coupon if it can be used now, otherwise a reason the checkout can show.
// With an email, the "first order only" and "one use per customer" rules are checked too (the database checks them again when the order is placed).
export async function findCoupon(raw: string, subtotalPaise: number, ctx: { email?: string } = {}): Promise<Coupon | { error: "invalid" | "min_not_met"; minRupees?: number; reason?: string }> {
  const code = raw.trim().toUpperCase();
  if (!CODE.test(code) || !supabaseConfigured()) return { error: "invalid" };
  const { data } = await supabase().from("coupons").select("*").eq("code", code).maybeSingle();
  if (!data) {
    const { data: g } = await supabase().from("gift_cards").select("balance_paise,active,expires_at").eq("code", code).maybeSingle();
    if (g && g.active && g.balance_paise > 0 && !(g.expires_at && new Date(g.expires_at) <= new Date())) return { code, kind: "gift", value: g.balance_paise, minSubtotalPaise: 0 };
    return { error: "invalid" };
  }
  let hist: CouponHistory | undefined;
  const email = ctx.email?.trim().toLowerCase();
  if (email && (data.first_order_only || data.once_per_customer)) {
    const base = () => supabase().from("orders").select("id", { count: "exact", head: true }).ilike("email", likeEscape(email)).neq("status", "cancelled");
    const [a, b] = await Promise.all([data.first_order_only ? base() : null, data.once_per_customer ? base().eq("coupon_code", code) : null]);
    hist = { ordersByEmail: a?.count ?? 0, usesByEmail: b?.count ?? 0 };
  }
  return checkCouponRow(data as CouponRow, subtotalPaise, new Date(), hist);
}

export async function redeemCoupon(code: string, email?: string): Promise<boolean> {
  const { data } = email ? await supabase().rpc("redeem_coupon", { p_code: code, p_email: email }) : await supabase().rpc("redeem_coupon", { p_code: code });
  return data === true;
}

// Gift cards are spent up front (so two checkouts cannot both use the same balance) and given back if the order fails.
export async function spendGift(code: string, paise: number): Promise<number> {
  const { data } = await supabase().rpc("spend_gift_card", { p_code: code, p_paise: paise });
  return typeof data === "number" ? data : 0;
}
export async function restoreGift(code: string, paise: number): Promise<void> {
  await supabase().rpc("restore_gift_card", { p_code: code, p_paise: paise });
}
