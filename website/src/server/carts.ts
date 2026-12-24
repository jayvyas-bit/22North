import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { supabase, supabaseConfigured } from "./supabase";

export type CartItem = { key: string; qty: number };
const secret = () => process.env.UNSUB_SECRET || process.env.CRON_SECRET || "";
export const unsubToken = (email: string) => createHmac("sha256", secret()).update("unsub:" + email.toLowerCase()).digest("hex").slice(0, 32);
export function unsubValid(email: string, token: string) {
  if (!secret() || token.length !== 32) return false;
  const a = Buffer.from(unsubToken(email)), b = Buffer.from(token);
  return a.length === b.length && timingSafeEqual(a, b);
}

/** Signed so only the person who got the email can open their saved bag on another device. */
export const bagToken = (email: string) => createHmac("sha256", secret()).update("bag:" + email.toLowerCase()).digest("hex").slice(0, 32);
export function bagValid(email: string, token: string) {
  if (!secret() || token.length !== 32) return false;
  const a = Buffer.from(bagToken(email)), b = Buffer.from(token);
  return a.length === b.length && timingSafeEqual(a, b);
}
/** Signed per order, so a "refill" email can open that order's items in the bag with no sign-in, and only for the person who got the email. */
export const againToken = (orderId: string) => createHmac("sha256", secret()).update("again:" + orderId).digest("hex").slice(0, 32);
export function againValid(orderId: string, token: string) {
  if (!secret() || token.length !== 32) return false;
  const a = Buffer.from(againToken(orderId)), b = Buffer.from(token);
  return a.length === b.length && timingSafeEqual(a, b);
}
export const againUrl = (site: string, orderId: string) => secret() ? `${site}/checkout?again=${encodeURIComponent(orderId)}.${againToken(orderId)}` : null;
export async function savedCart(email: string): Promise<CartItem[] | null> {
  if (!supabaseConfigured()) return null;
  const { data } = await supabase().from("abandoned_carts").select("items").eq("email", email.toLowerCase()).maybeSingle();
  return data && Array.isArray(data.items) && data.items.length ? data.items : null;
}

// Someone else's address cannot be used to send a stream of reminders: a changed cart earns a new one only after a week.
const recentlyReminded = (at?: string | null) => !!at && Date.now() - new Date(at).getTime() < 7 * 86_400_000;

export async function saveCart(email: string, items: CartItem[]) {
  if (!supabaseConfigured()) return;
  const e = email.toLowerCase();
  if ((await supabase().from("email_optout").select("email").eq("email", e).maybeSingle()).data) return;
  // A changed cart is a fresh chance for one reminder; the same cart saved again is not.
  const { data: old } = await supabase().from("abandoned_carts").select("items,reminded_at").eq("email", e).maybeSingle();
  const same = old && JSON.stringify(old.items) === JSON.stringify(items);
  await supabase().from("abandoned_carts").upsert({ email: e, items, saved_at: new Date().toISOString(), reminded_at: same || recentlyReminded(old?.reminded_at) ? old?.reminded_at ?? null : null });
}
export async function clearCart(email: string) {
  if (supabaseConfigured()) await supabase().from("abandoned_carts").delete().eq("email", email.toLowerCase());
}
export async function optOut(email: string) {
  if (!supabaseConfigured()) return;
  const e = email.toLowerCase();
  const a = await supabase().from("email_optout").upsert({ email: e });
  if (a.error) throw new Error(a.error.message); // the unsubscribe page must not say "done" when it was not
  await supabase().from("abandoned_carts").delete().eq("email", e);
}
/** Saved carts are personal data: forget the ones older than 3 days (7 when the second reminder automation is on). */
export async function purgeOldCarts(days = 3) {
  if (supabaseConfigured()) await supabase().from("abandoned_carts").delete().lt("saved_at", new Date(Date.now() - days * 864e5).toISOString());
}
// Carts saved 4 hours to 3 days ago, not yet reminded, no order from that email since.
export async function dueCarts(): Promise<{ email: string; items: CartItem[] }[]> {
  if (!supabaseConfigured()) return [];
  const now = Date.now();
  const { data } = await supabase().from("abandoned_carts").select("email,items,saved_at").is("reminded_at", null)
    .lt("saved_at", new Date(now - 4 * 3600e3).toISOString()).gt("saved_at", new Date(now - 3 * 864e5).toISOString()).order("saved_at", { ascending: true }).limit(50);
  const out: { email: string; items: CartItem[] }[] = [];
  for (const r of data ?? []) {
    const { count } = await supabase().from("orders").select("id", { count: "exact", head: true }).eq("email", r.email).gte("created_at", r.saved_at);
    const { data: o } = await supabase().from("email_optout").select("email").eq("email", r.email).maybeSingle();
    if (count || o) { await supabase().from("abandoned_carts").delete().eq("email", r.email); continue; }
    out.push({ email: r.email, items: r.items });
  }
  return out;
}
export const markReminded = async (email: string) => {
  const { error } = await supabase().from("abandoned_carts").update({ reminded_at: new Date().toISOString() }).eq("email", email);
  if (error) throw new Error(error.message); // otherwise the same person is emailed again tomorrow
};
