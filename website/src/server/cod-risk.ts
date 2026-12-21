import "server-only";
import { supabase, supabaseConfigured } from "./supabase";
import { restoreStars } from "./stars";
import { getSettings } from "./settings";
import { cleanRules, codDecision, codFlood, firstOrderCapHit, normEmail, normPhone, DEFAULT_RULES, type CodRules, type CodReason, type CourierKind } from "./cod-risk-rules";

// COD risk rules live in the settings table (key "cod_risk"); courier problems live in orders.delivery_issue (migration 0020).
// Everything here fails open: if the database or the migration is missing, a customer is never blocked by mistake.
let cache: { at: number; v: CodRules } | null = null;
let memRules: CodRules = DEFAULT_RULES;
const ISSUE = ["rto_initiated", "rto_delivered"];

export async function getRules(): Promise<CodRules> {
  if (!supabaseConfigured()) return memRules;
  if (cache && Date.now() - cache.at < 15_000) return cache.v;
  let v = DEFAULT_RULES;
  try { const { data } = await supabase().from("settings").select("value").eq("key", "cod_risk").maybeSingle(); v = cleanRules(data?.value); } catch { /* keep defaults */ }
  cache = { at: Date.now(), v };
  return v;
}
export async function saveRules(x: unknown): Promise<CodRules> {
  const r = cleanRules(x);
  if (!supabaseConfigured()) { memRules = r; return r; }
  const { error } = await supabase().from("settings").upsert({ key: "cod_risk", value: r, updated_at: new Date().toISOString() });
  if (error) throw new Error(error.message);
  cache = { at: Date.now(), v: r };
  return r;
}

/** Failed COD deliveries on record for this phone or email. 0 if unknown. */
export async function rtoCount(phone: string, email: string): Promise<number> {
  if (!supabaseConfigured()) return 0;
  try {
    const safe = normEmail(email).replace(/[,()*%_\\"']/g, "");
    const { data, error } = await supabase().from("orders").select("id").eq("method", "cod").in("delivery_issue", ISSUE).or(`phone.eq.${normPhone(phone)},email.ilike.${safe}`).limit(50);
    return error ? 0 : (data ?? []).length;
  } catch { return 0; }
}

/** True if this phone or email already has an order that was delivered. Unknown (no database, or an error) counts as true so nobody is blocked by mistake. */
export async function hasDeliveredOrder(phone: string, email: string): Promise<boolean> {
  if (!supabaseConfigured()) return true;
  try {
    const safe = normEmail(email).replace(/[,()*%_\\"']/g, "");
    const { data, error } = await supabase().from("orders").select("id").eq("status", "delivered").or(`phone.eq.${normPhone(phone)},email.ilike.${safe}`).limit(1);
    return error ? true : (data ?? []).length > 0;
  } catch { return true; }
}

/** Cash-on-delivery orders placed in the last hour that are still standing. 0 if unknown. */
export async function codLastHour(): Promise<number> {
  if (!supabaseConfigured()) return 0;
  try {
    const { count, error } = await supabase().from("orders").select("id", { count: "exact", head: true }).eq("method", "cod").neq("status", "cancelled").gte("created_at", new Date(Date.now() - 3600_000).toISOString());
    return error ? 0 : count ?? 0;
  } catch { return 0; }
}

/** Server-side COD gate used by checkout. `goodsPaise` = goods after discounts, for the first-order limit (defaults to the total). */
export async function checkCod(o: { phone: string; email: string; pincode: string; totalPaise: number; goodsPaise?: number }): Promise<{ ok: true } | { ok: false; reason: CodReason }> {
  try {
    if (codFlood(await codLastHour())) return { ok: false, reason: "busy" };
    const cap = (await getSettings()).codFirstMaxRupees;
    if (cap > 0 && firstOrderCapHit(cap, await hasDeliveredOrder(o.phone, o.email), o.goodsPaise ?? o.totalPaise)) return { ok: false, reason: "first_order_cap" };
    const rules = await getRules();
    const any = rules.blockPhones.length || rules.blockEmails.length || rules.blockPincodes.length || rules.autoBlockOn || rules.maxRupees > 0;
    if (!any) return { ok: true };
    return codDecision(rules, { ...o, rtoCount: rules.autoBlockOn ? await rtoCount(o.phone, o.email) : 0 });
  } catch { return { ok: true }; }
}

/** Courier scan about a problem delivery. Called from the Delhivery webhook; a repeated scan is not counted twice. */
export async function recordCourier(id: string, kind: CourierKind, reason: string, scanAt: string): Promise<{ ndrAttempt: number } | null> {
  if (!supabaseConfigured()) return null;
  try {
    const { data } = await supabase().from("orders").select("delivery_issue, ndr_attempts, ndr_last_scan, status").eq("id", id).maybeSingle();
    if (!data || ["cancelled", "refunded", "delivered"].includes(data.status)) return null;
    if (data.delivery_issue === "rto_delivered" && kind !== "rto_delivered") return null; // never step backwards
    const row: Record<string, unknown> = { delivery_issue: kind, updated_at: new Date().toISOString() };
    if (reason) row.ndr_reason = reason.slice(0, 200);
    if (kind === "ndr" && scanAt !== data.ndr_last_scan) { row.ndr_attempts = (data.ndr_attempts ?? 0) + 1; row.ndr_last_scan = scanAt; }
    await supabase().from("orders").update(row).eq("id", id);
    return typeof row.ndr_attempts === "number" ? { ndrAttempt: row.ndr_attempts } : null;
  } catch (e) { console.error("courier issue not recorded (run migration 0020?)", e instanceof Error ? e.message : e); return null; }
}
export async function clearIssue(id: string): Promise<void> {
  if (!supabaseConfigured()) return;
  try { await supabase().from("orders").update({ delivery_issue: null }).eq("id", id).not("delivery_issue", "is", null); } catch { /* migration not run */ }
}

export type IssueRow = { id: string; name: string; phone: string; email: string; city: string; pincode: string; method: string; totalPaise: number; status: string; trackingRef: string | null; issue: string; attempts: number; reason: string; contacted: boolean; restocked: boolean; rtoCount: number; createdAt: string };
export async function listIssues(): Promise<{ rows: IssueRow[]; ready: boolean }> {
  if (!supabaseConfigured()) return { rows: [], ready: true };
  const sel = "id, ship_name, phone, email, ship_city, ship_pincode, method, total_paise, status, tracking_ref, delivery_issue, ndr_attempts, ndr_reason, ndr_contacted_at, rto_restocked_at, created_at";
  const { data, error } = await supabase().from("orders").select(sel).not("delivery_issue", "is", null).order("updated_at", { ascending: false }).limit(200);
  if (error) return { rows: [], ready: false }; // migration 0020 not run yet
  const { data: past } = await supabase().from("orders").select("phone, email").eq("method", "cod").in("delivery_issue", ISSUE).limit(5000);
  const byPhone = new Map<string, number>(), byMail = new Map<string, number>();
  for (const p of past ?? []) { byPhone.set(normPhone(p.phone ?? ""), (byPhone.get(normPhone(p.phone ?? "")) ?? 0) + 1); byMail.set(normEmail(p.email ?? ""), (byMail.get(normEmail(p.email ?? "")) ?? 0) + 1); }
  return { ready: true, rows: (data ?? []).map((r: any) => ({
    id: r.id, name: r.ship_name ?? "", phone: r.phone ?? "", email: r.email ?? "", city: r.ship_city ?? "", pincode: r.ship_pincode ?? "", method: r.method, totalPaise: r.total_paise, status: r.status,
    trackingRef: r.tracking_ref, issue: r.delivery_issue, attempts: r.ndr_attempts ?? 0, reason: r.ndr_reason ?? "", contacted: !!r.ndr_contacted_at, restocked: !!r.rto_restocked_at, createdAt: r.created_at,
    rtoCount: Math.max(byPhone.get(normPhone(r.phone ?? "")) ?? 0, byMail.get(normEmail(r.email ?? "")) ?? 0),
  })) };
}

export async function markContacted(id: string): Promise<boolean> {
  if (!supabaseConfigured()) return false;
  const { data, error } = await supabase().from("orders").update({ ndr_contacted_at: new Date().toISOString() }).eq("id", id).not("delivery_issue", "is", null).select("id");
  return !error && (data ?? []).length > 0;
}
/** Cancel and put stock back, once. Uses the same cancel_order step as every other cancel (see migration 0020). */
export async function restockUndelivered(id: string, rto: boolean): Promise<boolean> {
  if (!supabaseConfigured()) return false;
  const { data, error } = await supabase().rpc("restock_undelivered", { p_id: id, p_rto: rto });
  if (error) throw new Error(error.message);
  if (data === true) await restoreStars({ orderId: id }).catch(() => {}); // North Rituals spent on this order go back, like any cancel
  return data === true;
}
