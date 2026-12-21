import "server-only";
import { supabase, supabaseConfigured } from "./supabase";
import { STAR_PERCENT, STAR_DAYS } from "../site/stars-rule";

// North Rituals storage. Everything is a no-op without a database (local dev).
export type StarLot = { remainingPaise: number; expiresAt: string };

export async function starLots(email: string): Promise<StarLot[]> {
  if (!supabaseConfigured()) return [];
  const { data } = await supabase().from("north_stars").select("remaining_paise,expires_at").ilike("email", email.replace(/[\\%_]/g, "\\$&")).gt("remaining_paise", 0).gt("expires_at", new Date().toISOString()).order("expires_at");
  return (data ?? []).map((r: any) => ({ remainingPaise: r.remaining_paise, expiresAt: r.expires_at }));
}
export const starBalance = async (email: string) => (await starLots(email)).reduce((n, l) => n + l.remainingPaise, 0);

export async function awardStars(orderId: string): Promise<void> {
  if (!supabaseConfigured()) return;
  await supabase().rpc("award_stars", { p_order: orderId, p_percent: STAR_PERCENT, p_days: STAR_DAYS });
}
/** A refunded order gives back the Rituals it earned (whatever is still unspent). Returns the paise taken back. */
export async function clawbackStars(orderId: string): Promise<number> {
  if (!supabaseConfigured()) return 0;
  const { data } = await supabase().rpc("clawback_stars", { p_order: orderId });
  return typeof data === "number" ? data : 0;
}
/** Owner adjustment: positive adds a batch that lasts `days`, negative removes from the soonest-to-expire. Returns the signed paise applied. */
export async function adjustStars(email: string, paise: number, days: number, reason: string, by: string): Promise<number> {
  if (!supabaseConfigured()) return 0;
  const { data, error } = await supabase().rpc("adjust_stars", { p_email: email, p_paise: paise, p_days: days, p_reason: reason, p_by: by });
  if (error) throw new Error(error.message);
  return typeof data === "number" ? data : 0;
}
export type StarAdjustment = { paise: number; reason: string; by: string; at: string };
export async function starAdjustments(email: string): Promise<StarAdjustment[]> {
  if (!supabaseConfigured()) return [];
  const { data } = await supabase().from("star_adjustments").select("paise,reason,by,created_at").ilike("email", email.replace(/[\\%_]/g, "\\$&")).order("created_at", { ascending: false }).limit(50);
  return (data ?? []).map((r: any) => ({ paise: r.paise, reason: r.reason, by: r.by, at: r.created_at }));
}
/** Live batches that expire within `days` and have not had a reminder yet, grouped by customer. */
export async function expiringSoon(days: number): Promise<{ email: string; ids: string[]; paise: number; expiresAt: string }[]> {
  if (!supabaseConfigured()) return [];
  const { data } = await supabase().from("north_stars").select("id,email,remaining_paise,expires_at").is("reminded_at", null).gt("remaining_paise", 0)
    .gt("expires_at", new Date().toISOString()).lt("expires_at", new Date(Date.now() + days * 864e5).toISOString()).order("expires_at").limit(500);
  const by = new Map<string, { email: string; ids: string[]; paise: number; expiresAt: string }>();
  for (const r of (data ?? []) as { id: string; email: string; remaining_paise: number; expires_at: string }[]) { const g = by.get(r.email) ?? { email: r.email, ids: [], paise: 0, expiresAt: r.expires_at }; g.ids.push(r.id); g.paise += r.remaining_paise; by.set(r.email, g); }
  return [...by.values()];
}
export async function markStarsReminded(ids: string[]): Promise<void> {
  const { error } = await supabase().from("north_stars").update({ reminded_at: new Date().toISOString() }).in("id", ids);
  if (error) throw new Error(error.message); // otherwise the same person is emailed again tomorrow
}

export async function spendStars(email: string, paise: number, key: string): Promise<number> {
  const { data } = await supabase().rpc("spend_stars", { p_email: email, p_paise: paise, p_key: key });
  return typeof data === "number" ? data : 0;
}
export async function attachStars(key: string, orderId: string): Promise<void> { await supabase().rpc("attach_stars", { p_key: key, p_order: orderId }); }
export async function restoreStars(by: { key?: string; orderId?: string }): Promise<void> {
  if (!supabaseConfigured()) return;
  await supabase().rpc("restore_stars", { p_key: by.key ?? null, p_order: by.orderId ?? null });
}

/** The confirmed email of the signed-in customer behind a request, or null. */
export async function signedInEmail(req: Request): Promise<string | null> {
  if (!supabaseConfigured()) return null;
  const token = /^Bearer (.+)$/.exec(req.headers.get("authorization") ?? "")?.[1];
  if (!token) return null;
  const { data, error } = await supabase().auth.getUser(token);
  return error || !data?.user?.email || !data.user.email_confirmed_at ? null : data.user.email.toLowerCase();
}

export type StarEvent = { kind: "earned" | "spent" | "expired" | "adjusted"; paise: number; at: string; orderId: string | null; note?: string };
/** Everything that has happened to this customer's stars, newest first. */
export async function starHistory(email: string): Promise<StarEvent[]> {
  if (!supabaseConfigured()) return [];
  const { data: lots } = await supabase().from("north_stars").select("id,order_id,amount_paise,remaining_paise,expires_at,created_at").ilike("email", email.replace(/[\\%_]/g, "\\$&"));
  const ids = (lots ?? []).map((l: any) => l.id);
  const { data: spends } = ids.length ? await supabase().from("star_spends").select("star_id,order_id,paise,created_at").in("star_id", ids) : { data: [] as any[] };
  const now = Date.now(), ev: StarEvent[] = [];
  for (const l of lots ?? []) {
    if (!String(l.order_id).startsWith("adj-")) ev.push({ kind: "earned", paise: l.amount_paise, at: l.created_at, orderId: l.order_id }); // hand-made batches show as adjustments
    if (new Date(l.expires_at).getTime() <= now && l.remaining_paise > 0) ev.push({ kind: "expired", paise: l.remaining_paise, at: l.expires_at, orderId: l.order_id });
  }
  for (const sp of spends ?? []) ev.push({ kind: "spent", paise: sp.paise, at: sp.created_at, orderId: sp.order_id });
  for (const a of await starAdjustments(email)) ev.push({ kind: "adjusted", paise: a.paise, at: a.at, orderId: null, note: a.reason });
  return ev.sort((a, b) => b.at.localeCompare(a.at));
}
