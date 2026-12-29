import "server-only";
import { supabase, supabaseConfigured } from "./supabase";
import { sendEmail, site, emailConfigured } from "./email";
import { priceCart } from "./pricing";
import { bagOf } from "./cart-mail";
import { unsubToken } from "./carts";
import { reviewUrl } from "./reviews";
import { againUrl } from "./carts";
import { orders } from "./orders";
import { getCatalog } from "./catalog";
import { getSettings } from "./settings";
import { lowStockAt } from "./order-flow";
import { report } from "./errors";
import { runLegacyReminders } from "./legacy-reminders";
import { JOBS, parseAuto, yesterdayIST, runCartJob, runSummaryJob, runBackupJob, runReviewJob, runRefillJob, runWinbackJob, buyerName, MAIL_GAP_DAYS, type AutoConfig, type Ctx, type JobKey, type JobResult, type CartStore, type SummaryStore, type ReviewStore, type RefillStore } from "./automations";

// Real wiring for the automations. Settings live in the existing `settings` table (rows "automations" and "automation_runs"),
// and "already sent" is recorded in automation_sent (migration 0029). Without that table nothing customer-facing is sent.
const CFG_KEY = "automations", RUN_KEY = "automation_runs";
const mem: { cfg: AutoConfig | null; runs: Record<string, JobResult> } = { cfg: null, runs: {} };

export async function loadConfig(): Promise<AutoConfig> {
  if (!supabaseConfigured()) return mem.cfg ?? parseAuto(null);
  const r = await supabase().from("settings").select("value").eq("key", CFG_KEY).maybeSingle();
  return parseAuto(r.data?.value);
}
export async function saveConfig(cfg: AutoConfig): Promise<boolean> {
  if (!supabaseConfigured()) return false;
  const r = await supabase().from("settings").upsert({ key: CFG_KEY, value: cfg, updated_at: new Date().toISOString() });
  return !r.error;
}
export async function loadRuns(): Promise<Record<string, JobResult>> {
  if (!supabaseConfigured()) return mem.runs;
  const r = await supabase().from("settings").select("value").eq("key", RUN_KEY).maybeSingle();
  return (r.data?.value && typeof r.data.value === "object" ? r.data.value : {}) as Record<string, JobResult>;
}
async function saveRuns(results: JobResult[]) {
  const runs = { ...(await loadRuns()) };
  for (const x of results) if (x.status !== "off") runs[x.job] = x;
  if (!supabaseConfigured()) { mem.runs = runs; return; }
  await supabase().from("settings").upsert({ key: RUN_KEY, value: runs, updated_at: new Date().toISOString() });
}
export const ownerEmail = () => process.env.OWNER_EMAIL || (process.env.ADMIN_EMAILS ?? "").split(",")[0]?.trim() || null;
const secretSet = () => !!(process.env.UNSUB_SECRET || process.env.CRON_SECRET);
/** True when the "already sent" table exists. */
export async function sentTableReady(): Promise<boolean> {
  if (!supabaseConfigured()) return false;
  return !(await supabase().from("automation_sent").select("kind", { head: true, count: "exact" }).limit(1)).error;
}

const claim = async (kind: string, ref: string) => {
  const { error } = await supabase().from("automation_sent").insert({ kind, ref });
  if (!error) return true;
  if (error.code === "23505") return false;
  throw new Error("automation_sent: " + error.message); // table missing or database down: send nothing
};
const release = async (kind: string, ref: string) => { await supabase().from("automation_sent").delete().eq("kind", kind).eq("ref", ref); };

// The 7 day rule: one row per marketing email (kind "mkt", ref "email|time"), read back by sent_at. Any doubt means hold back.
const likeEsc = (e: string) => e.replace(/[\\%_]/g, (c) => "\\" + c);
const quiet = async (email: string) => {
  const since = new Date(Date.now() - MAIL_GAP_DAYS * 864e5).toISOString();
  const r = await supabase().from("automation_sent").select("ref", { head: true, count: "exact" }).eq("kind", "mkt").like("ref", likeEsc(email.toLowerCase()) + "|%").gte("sent_at", since);
  return !!r.error || (r.count ?? 0) > 0;
};
export const markMailed = async (email: string) => { await supabase().from("automation_sent").insert({ kind: "mkt", ref: `${email.toLowerCase()}|${Date.now()}` }); };

const cartStore = (): CartStore => ({
  async list() {
    const since = new Date(Date.now() - 7 * 864e5).toISOString();
    const { data } = await supabase().from("abandoned_carts").select("email,items,saved_at,reminded_at").gt("saved_at", since).order("saved_at", { ascending: true }).limit(200);
    const rows = data ?? [], emails = rows.map((r) => r.email);
    if (!rows.length) return [];
    const [opt, ord] = await Promise.all([
      supabase().from("email_optout").select("email").in("email", emails),
      supabase().from("orders").select("email,created_at").in("email", emails).gte("created_at", since),
    ]);
    const out = new Set((opt.data ?? []).map((x) => x.email));
    return rows.map((r) => ({ email: r.email, items: Array.isArray(r.items) ? r.items : [], savedAt: r.saved_at, remindedAt: r.reminded_at, optedOut: out.has(r.email), orderedSince: (ord.data ?? []).some((o) => o.email === r.email && o.created_at >= r.saved_at) }));
  },
  async price(items, email) { const p = await priceCart(items, "online"); return "error" in p ? null : bagOf(p, email, site().url); },
  async claimFirst(email) { const r = await supabase().from("abandoned_carts").update({ reminded_at: new Date().toISOString() }).eq("email", email).is("reminded_at", null).select("email"); return !r.error && !!r.data?.length; },
  async releaseFirst(email) { await supabase().from("abandoned_carts").update({ reminded_at: null }).eq("email", email); },
  async couponOk(code) {
    const { data } = await supabase().from("coupons").select("active,expires_at,max_uses,used").eq("code", code).maybeSingle();
    return !!data && data.active && (!data.expires_at || Date.parse(data.expires_at) > Date.now()) && (data.max_uses == null || data.used < data.max_uses);
  },
});

const summaryStore = (): SummaryStore => ({
  async gather(now) {
    const count = async (table: string, f: (q: any) => any) => { if (!supabaseConfigured()) return 0; const r = await f(supabase().from(table).select("id", { count: "exact", head: true })); return r.count ?? 0; };
    const y = yesterdayIST(now), SALE = ["placed", "paid", "packed", "shipped", "delivered"];
    const [counts, messages, returns, light] = await Promise.all([
      orders.counts(), count("contact_messages", (q) => q.eq("handled", false)), count("return_requests", (q) => q.eq("status", "requested")),
      orders.light(new Date(y.from - 864e5).toISOString(), 5000),
    ]);
    const yes = light.rows.filter((o) => SALE.includes(o.status) && Date.parse(o.createdAt) >= y.from && Date.parse(o.createdAt) < y.to);
    const lowStock: { name: string; left: number }[] = [];
    if (supabaseConfigured()) {
      const inv = await supabase().from("inventory").select("line_key,on_hand").lte("on_hand", lowStockAt()).order("on_hand", { ascending: true }).limit(15);
      const [cat, cfg] = [await getCatalog({ includeHidden: true }), await getSettings()];
      for (const r of inv.data ?? []) {
        const [pid, sc] = String(r.line_key).split("-"), d = cat.find((x) => x.id === pid);
        if (!d || !d.active) continue;
        lowStock.push({ name: d.name + (d.scents.length ? `, ${cfg.fragrances[Number(sc)]?.name ?? "scent " + sc}` : ""), left: r.on_hand });
      }
    }
    return { toPack: counts.ship ?? 0, toShip: counts.packed ?? 0, codToConfirm: counts.cod_confirm ?? 0, returnsWaiting: returns, messagesUnanswered: messages, lowStock, yesterday: { count: yes.length, paise: yes.reduce((n, o) => n + o.totalPaise, 0) } };
  },
});

const reviewStore = (): ReviewStore => ({
  async delivered(fromISO, toISO) {
    const o = await supabase().from("orders").select("id,email,ship_name,updated_at").eq("status", "delivered").gte("updated_at", fromISO).lte("updated_at", toISO).order("updated_at", { ascending: true }).limit(200);
    const rows = o.data ?? [], ids = rows.map((r) => r.id), emails = [...new Set(rows.map((r) => r.email))];
    if (!rows.length) return [];
    const [lines, rev, opt, nm] = await Promise.all([
      supabase().from("order_lines").select("order_id,name").in("order_id", ids),
      supabase().from("reviews").select("order_id").in("order_id", ids),
      supabase().from("email_optout").select("email").in("email", emails),
      supabase().from("orders").select("email,ship_name").in("email", emails).limit(2000),
    ]);
    const names = (e: string) => (nm.data ?? []).filter((x) => x.email === e).map((x) => x.ship_name as string);
    const reviewed = new Set((rev.data ?? []).map((x) => x.order_id)), out = new Set((opt.data ?? []).map((x) => x.email));
    return rows.map((r) => ({ id: r.id, email: r.email, name: buyerName(r.email, r.ship_name, names(r.email)), deliveredAt: r.updated_at, lines: (lines.data ?? []).filter((l) => l.order_id === r.id).map((l) => ({ name: l.name })), reviewed: reviewed.has(r.id), optedOut: out.has(r.email) }));
  },
});

const KIND: Record<string, "candle" | "incense"> = { p1: "candle", p2: "incense", p3: "incense", p4: "incense" }; // home decor never runs out
const refillStore = (): RefillStore => ({
  async delivered(fromISO, toISO) {
    const o = await supabase().from("orders").select("id,email,ship_name,updated_at").eq("status", "delivered").gte("updated_at", fromISO).lte("updated_at", toISO).order("updated_at", { ascending: true }).limit(200);
    const rows = o.data ?? [], ids = rows.map((r) => r.id), emails = [...new Set(rows.map((r) => r.email))];
    if (!rows.length) return [];
    const [lines, opt, later, nm] = await Promise.all([
      supabase().from("order_lines").select("order_id,product_id,name,option,qty").in("order_id", ids),
      supabase().from("email_optout").select("email").in("email", emails),
      supabase().from("orders").select("email,created_at").in("email", emails).gte("created_at", fromISO).not("status", "in", "(cancelled,awaiting_payment)"),
      supabase().from("orders").select("email,ship_name").in("email", emails).not("status", "in", "(cancelled,awaiting_payment)").limit(2000),
    ]);
    const names = (e: string) => (nm.data ?? []).filter((x) => x.email === e).map((x) => x.ship_name as string);
    const out = new Set((opt.data ?? []).map((x) => x.email));
    return rows.map((r) => ({
      id: r.id, email: r.email, name: buyerName(r.email, r.ship_name, names(r.email)), deliveredAt: r.updated_at, optedOut: out.has(r.email),
      lines: (lines.data ?? []).filter((l) => l.order_id === r.id).map((l) => ({ name: l.name, kind: KIND[l.product_id] ?? ("other" as const), option: l.option || undefined, qty: l.qty })),
      orderedSince: (later.data ?? []).some((x) => x.email === r.email && x.created_at > r.updated_at),
    }));
  },
});

export type RunOpts = { dry?: boolean; only?: JobKey; force?: boolean; cfg?: AutoConfig; now?: number };
/** Runs the switched-on jobs (or just `only`). Each job is isolated: one failing never stops the others. Dry runs send and record nothing. */
export async function runJobs(o: RunOpts = {}): Promise<JobResult[]> {
  const cfg = o.cfg ?? await loadConfig(), now = o.now ?? Date.now(), dry = !!o.dry;
  const ready = supabaseConfigured() && (dry || await sentTableReady());
  const ctx: Ctx = {
    now, dry, cfg, site: site(), ownerEmail: ownerEmail(), emailReady: emailConfigured(), linksReady: secretSet(), force: o.force,
    send: sendEmail, claim, release, quiet, mark: markMailed,
    unsubUrl: (e) => `${site().url}/api/unsubscribe?e=${encodeURIComponent(e)}&t=${unsubToken(e)}`,
    reviewUrl: (id) => reviewUrl(site().url, id),
    againUrl: (id) => againUrl(site().url, id),
  };
  const out: JobResult[] = [], at = new Date(now).toISOString();
  for (const job of o.only ? [o.only] : JOBS) {
    if (!dry && !cfg[job].on) { out.push({ job, status: "off", found: 0, sent: 0, dry, note: "Switched off.", at }); continue; }
    if (!ready) { out.push({ job, status: "skipped", found: 0, sent: 0, dry, note: supabaseConfigured() ? "Run database update 0029_automations in Supabase first." : "No database connected.", at }); continue; }
    try {
      out.push(job === "cart" ? await runCartJob(ctx, cartStore()) : job === "summary" ? await runSummaryJob(ctx, summaryStore()) : job === "backup" ? await runBackupJob(ctx) : job === "review" ? await runReviewJob(ctx, reviewStore()) : job === "refill" ? await runRefillJob(ctx, refillStore()) : await runWinbackJob(ctx, refillStore()));
    } catch (e) {
      await report(e, { where: "automation." + job });
      out.push({ job, status: "error", found: 0, sent: 0, dry, note: "Something went wrong. It will try again at the next run.", at });
    }
  }
  if (!dry) await saveRuns(out).catch(() => {});
  return out;
}

/** What the single daily cron does: the older reminders (North Rituals, and carts while the new cart automation is off), then the four jobs. */
export async function runDaily(): Promise<{ legacy: unknown; jobs: JobResult[] }> {
  const cfg = await loadConfig();
  let legacy: unknown = null;
  try { legacy = await runLegacyReminders({ mark: markMailed, quiet, carts: !cfg.cart.on, purgeDays: cfg.cart.on && cfg.cart.second ? 7 : 3 }); } catch (e) { await report(e, { where: "cron.legacy" }); legacy = { error: true }; }
  return { legacy, jobs: await runJobs({ cfg }) };
}
