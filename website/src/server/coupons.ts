import "server-only";
import { supabase, supabaseConfigured } from "./supabase";

export type Coupon = { code: string; kind: "percent" | "flat"; value: number; minSubtotalPaise: number };
export const CODE = /^[A-Z0-9_-]{3,24}$/;

export function discountPaise(c: Coupon, subtotalPaise: number): number {
  if (subtotalPaise < c.minSubtotalPaise) return 0;
  const d = c.kind === "percent" ? Math.round((subtotalPaise * c.value) / 100) : c.value * 100;
  return Math.max(0, Math.min(d, subtotalPaise));
}

// Returns the coupon if it can be used now, otherwise a reason the checkout can show.
export async function findCoupon(raw: string, subtotalPaise: number): Promise<Coupon | { error: "invalid" | "min_not_met"; minRupees?: number }> {
  const code = raw.trim().toUpperCase();
  if (!CODE.test(code) || !supabaseConfigured()) return { error: "invalid" };
  const { data } = await supabase().from("coupons").select("*").eq("code", code).maybeSingle();
  if (!data || !data.active || (data.expires_at && new Date(data.expires_at) <= new Date()) || (data.max_uses !== null && data.used >= data.max_uses)) return { error: "invalid" };
  if (subtotalPaise < data.min_subtotal_rupees * 100) return { error: "min_not_met", minRupees: data.min_subtotal_rupees };
  return { code, kind: data.kind, value: data.value, minSubtotalPaise: data.min_subtotal_rupees * 100 };
}

export async function redeemCoupon(code: string): Promise<boolean> {
  const { data } = await supabase().rpc("redeem_coupon", { p_code: code });
  return data === true;
}
