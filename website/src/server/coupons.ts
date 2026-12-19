import "server-only";
import { supabase, supabaseConfigured } from "./supabase";

export type Coupon = { code: string; kind: "percent" | "flat" | "gift"; value: number; minSubtotalPaise: number }; // gift: value is the card balance in paise
export const CODE = /^[A-Z0-9_-]{3,24}$/;

export function discountPaise(c: Coupon, subtotalPaise: number): number {
  if (subtotalPaise < c.minSubtotalPaise) return 0;
  if (c.kind === "gift") return Math.max(0, Math.min(c.value, subtotalPaise));
  const d = c.kind === "percent" ? Math.round((subtotalPaise * c.value) / 100) : c.value * 100;
  return Math.max(0, Math.min(d, subtotalPaise));
}

// Returns the coupon if it can be used now, otherwise a reason the checkout can show.
export async function findCoupon(raw: string, subtotalPaise: number): Promise<Coupon | { error: "invalid" | "min_not_met"; minRupees?: number }> {
  const code = raw.trim().toUpperCase();
  if (!CODE.test(code) || !supabaseConfigured()) return { error: "invalid" };
  const { data } = await supabase().from("coupons").select("*").eq("code", code).maybeSingle();
  if (!data) {
    const { data: g } = await supabase().from("gift_cards").select("balance_paise,active,expires_at").eq("code", code).maybeSingle();
    if (g && g.active && g.balance_paise > 0 && !(g.expires_at && new Date(g.expires_at) <= new Date())) return { code, kind: "gift", value: g.balance_paise, minSubtotalPaise: 0 };
    return { error: "invalid" };
  }
  if (!data.active || (data.expires_at && new Date(data.expires_at) <= new Date()) || (data.max_uses !== null && data.used >= data.max_uses)) return { error: "invalid" };
  if (subtotalPaise < data.min_subtotal_rupees * 100) return { error: "min_not_met", minRupees: data.min_subtotal_rupees };
  return { code, kind: data.kind, value: data.value, minSubtotalPaise: data.min_subtotal_rupees * 100 };
}

export async function redeemCoupon(code: string): Promise<boolean> {
  const { data } = await supabase().rpc("redeem_coupon", { p_code: code });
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
