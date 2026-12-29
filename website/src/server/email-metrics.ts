import "server-only";
import { supabase, supabaseConfigured } from "./supabase";
import { CAMPAIGN, ATTRIBUTION_DAYS, summarize, type Counted } from "./email-metrics-core";

// What each email sent, how many came back, and which orders followed. Every write is best effort: it must never slow down or fail an email or an order.
const COUNTED = ["placed", "paid", "packed", "shipped", "delivered"]; // an order only counts as revenue once it is real (not unpaid, cancelled or refunded)
/** What one email costs to send, in paise. Resend charges a fraction of a rupee; set EMAIL_COST_PAISE to your plan's real figure. */
export const costPerEmail = () => { const n = Number(process.env.EMAIL_COST_PAISE); return Number.isFinite(n) && n >= 0 && process.env.EMAIL_COST_PAISE ? n : 8; };

export async function logEvent(campaign: string, kind: "sent" | "visit"): Promise<void> {
  if (!supabaseConfigured() || !CAMPAIGN.test(campaign)) return;
  try { await supabase().from("email_events").insert({ campaign, kind }); } catch { /* counting is optional */ }
}
/** Remember that this order came from an email. Called after the order exists; a failure here never touches the order. */
export async function attributeOrder(orderId: string, campaign: string): Promise<void> {
  if (!supabaseConfigured() || !CAMPAIGN.test(campaign)) return;
  try { await supabase().from("email_orders").upsert({ order_id: orderId, campaign }, { onConflict: "order_id", ignoreDuplicates: true }); } catch { /* optional */ }
}

export async function emailReport(days: number) {
  const since = new Date(Date.now() - days * 86400000).toISOString();
  const db = supabase();
  const names = new Set<string>();
  const evs = await Promise.all((["sent", "visit"] as const).map(async (kind) => {
    // Page through the rows: the database hands back at most 1000 at a time.
    const counts: Record<string, number> = {};
    for (let from = 0; from < 200000; from += 1000) {
      const { data, error } = await db.from("email_events").select("campaign").eq("kind", kind).gte("at", since).order("id").range(from, from + 999);
      if (error) return null;
      for (const r of data ?? []) { counts[r.campaign] = (counts[r.campaign] ?? 0) + 1; names.add(r.campaign); }
      if ((data?.length ?? 0) < 1000) break;
    }
    return counts;
  }));
  if (!evs[0] || !evs[1]) return { ready: false as const };
  const orders: Counted["orders"] = {};
  const links: { order_id: string; campaign: string }[] = [];
  for (let from = 0; from < 50000; from += 1000) {
    const { data, error } = await db.from("email_orders").select("order_id,campaign").gte("at", since).order("at").range(from, from + 999);
    if (error) return { ready: false as const };
    links.push(...(data ?? []));
    if ((data?.length ?? 0) < 1000) break;
  }
  for (let i = 0; i < links.length; i += 200) {
    const part = links.slice(i, i + 200);
    const { data } = await db.from("orders").select("id,status,total_paise").in("id", part.map((l) => l.order_id)).in("status", COUNTED);
    const byId = new Map((data ?? []).map((o) => [o.id, o.total_paise as number]));
    for (const l of part) { const p = byId.get(l.order_id); if (p != null) { const o = (orders[l.campaign] ??= { n: 0, paise: 0 }); o.n++; o.paise += p; } }
  }
  return { ready: true as const, days, costPerEmailPaise: costPerEmail(), attributionDays: ATTRIBUTION_DAYS, ...summarize({ sent: evs[0], visits: evs[1], orders }, costPerEmail()) };
}
