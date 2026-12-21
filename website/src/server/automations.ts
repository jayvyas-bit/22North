// The four automations as plain functions. Everything they touch (time, sending, the "already sent" record, the data) is passed in,
// so the tests run them with fakes and the real wiring lives in automations-io.ts. Money is paise.
import { cartReminder } from "./email-templates";
import type { Bag } from "./email-layout";
import { cartReminderTwo, reviewRequest, dailySummary, backupNote, summaryTodo, type Summary } from "./email-auto";
import type { Site } from "./email-layout";

import { JOBS, DEFAULT_AUTO, CAP, parseAuto, type AutoConfig, type JobKey } from "./automations-config";
export { JOBS, DEFAULT_AUTO, CAP, parseAuto, type AutoConfig, type JobKey };

// ---- India time (UTC+5:30, no daylight saving): "yesterday" and "Sunday" mean the shop's day ----
const IST = 19_800_000, DAY = 86_400_000;
export const istDate = (ms: number) => new Date(ms + IST).toISOString().slice(0, 10);
export const isSundayIST = (ms: number) => new Date(ms + IST).getUTCDay() === 0;
/** Start and end (exclusive) of the previous shop day, as epoch ms. */
export function yesterdayIST(ms: number): { from: number; to: number } {
  const midnight = Math.floor((ms + IST) / DAY) * DAY - IST;
  return { from: midnight - DAY, to: midnight };
}

// ---- shared shapes ----
export type Mail = { to: string; subject: string; html: string; text: string; unsubscribeUrl?: string };
export type JobResult = { job: JobKey; status: "ok" | "off" | "skipped" | "error"; found: number; sent: number; dry: boolean; note: string; at: string };
export type Ctx = {
  now: number; dry: boolean; cfg: AutoConfig; site: Site; ownerEmail: string | null; emailReady: boolean;
  /** False when CRON_SECRET is not set: unsubscribe and review links could not be signed, so customer emails must not go out. */
  linksReady: boolean;
  send: (m: Mail) => Promise<boolean>;
  /** Writes "this was sent" and returns true only for the caller that wrote it first. */
  claim: (kind: string, ref: string) => Promise<boolean>;
  release: (kind: string, ref: string) => Promise<void>;
  unsubUrl: (email: string) => string;
  reviewUrl: (orderId: string) => string | null;
  /** Run now on a Sunday-only job: do it today anyway. */
  force?: boolean;
  cap?: number;
};
const res = (ctx: Ctx, job: JobKey, status: JobResult["status"], note: string, found = 0, sent = 0): JobResult => ({ job, status, found, sent, dry: ctx.dry, note, at: new Date(ctx.now).toISOString() });
const capOf = (ctx: Ctx) => Math.min(ctx.cap ?? CAP, CAP);

// ---------- 1. Abandoned-cart reminders ----------
export type CartRow = { email: string; items: { key: string; qty: number }[]; savedAt: string; remindedAt: string | null; optedOut: boolean; orderedSince: boolean };
export type CartStore = {
  list(): Promise<CartRow[]>;
  /** Lines for the email, or null when something in the bag is gone or sold out. */
  price(items: CartRow["items"], email: string): Promise<Bag | null>;
  /** Marks reminder 1 as sent, only if it was not yet. True for the first caller only. */
  claimFirst(email: string): Promise<boolean>;
  releaseFirst(email: string): Promise<void>;
  couponOk(code: string): Promise<boolean>;
};
/** Which reminder (if any) this saved cart is due for right now. People who unsubscribed or ordered since are never due. */
export function cartStage(r: CartRow, cfg: AutoConfig["cart"], now: number): "first" | "second" | null {
  if (r.optedOut || r.orderedSince || !r.email) return null;
  const saved = Date.parse(r.savedAt);
  if (!r.remindedAt) return now - saved >= cfg.afterHours * 3600e3 ? "first" : null;
  return cfg.second && now - Date.parse(r.remindedAt) >= cfg.secondAfterHours * 3600e3 ? "second" : null;
}
export async function runCartJob(ctx: Ctx, store: CartStore): Promise<JobResult> {
  const due = (await store.list()).map((r) => ({ r, stage: cartStage(r, ctx.cfg.cart, ctx.now) })).filter((x) => x.stage).sort((a, b) => a.r.savedAt.localeCompare(b.r.savedAt));
  if (ctx.dry) return res(ctx, "cart", "ok", due.length ? `${due.length} reminder${due.length === 1 ? "" : "s"} would be sent now.` : "Nothing is due right now.", Math.min(due.length, capOf(ctx)));
  if (!ctx.emailReady) return res(ctx, "cart", "skipped", "Email is not set up yet (Resend key missing).", due.length);
  if (!ctx.linksReady) return res(ctx, "cart", "skipped", "CRON_SECRET is not set, so the unsubscribe link cannot be made.", due.length);
  let sent = 0, failed = 0, skipped = 0;
  const code = ctx.cfg.cart.code && (await store.couponOk(ctx.cfg.cart.code)) ? ctx.cfg.cart.code : null;
  for (const { r, stage } of due) {
    if (sent >= capOf(ctx)) break;
    try {
      const lines = await store.price(r.items, r.email);
      const unsub = ctx.unsubUrl(r.email);
      if (stage === "first") {
        if (!(await store.claimFirst(r.email))) continue;
        if (!lines) { skipped++; continue; } // something in it is gone: mark it done, do not nag
        const ok = await ctx.send({ to: r.email, ...cartReminder(ctx.site, lines, unsub), unsubscribeUrl: unsub });
        if (ok) sent++; else { failed++; await store.releaseFirst(r.email); }
      } else {
        if (!lines) { skipped++; continue; }
        const ref = `${r.email}|${r.savedAt}`;
        if (!(await ctx.claim("cart2", ref))) continue;
        const ok = await ctx.send({ to: r.email, ...cartReminderTwo(ctx.site, lines, unsub, code), unsubscribeUrl: unsub });
        if (ok) sent++; else { failed++; await ctx.release("cart2", ref); }
      }
    } catch { failed++; }
  }
  const note = `Sent ${sent}${due.length > sent + failed + skipped ? ` (limit of ${capOf(ctx)} per run, the rest go tomorrow)` : ""}${skipped ? `, ${skipped} skipped because something in the bag is gone` : ""}${failed ? `, ${failed} could not be sent` : ""}.`;
  return res(ctx, "cart", failed && !sent ? "error" : "ok", note, due.length, sent);
}

// ---------- 2. Daily summary to the owner ----------
export type SummaryStore = { gather(now: number): Promise<Summary> };
export async function runSummaryJob(ctx: Ctx, store: SummaryStore): Promise<JobResult> {
  const d = await store.gather(ctx.now), todo = summaryTodo(d);
  if (!todo && !ctx.cfg.summary.always) return res(ctx, "summary", "skipped", `Nothing needs you today, so no email. (Yesterday: ${d.yesterday.count} order${d.yesterday.count === 1 ? "" : "s"}.)`, 0);
  if (ctx.dry) return res(ctx, "summary", "ok", `A summary email would go out now: ${todo} thing${todo === 1 ? "" : "s"} to look at.`, 1);
  if (!ctx.ownerEmail) return res(ctx, "summary", "skipped", "No owner email set. Add OWNER_EMAIL in Vercel.", 1);
  if (!ctx.emailReady) return res(ctx, "summary", "skipped", "Email is not set up yet (Resend key missing).", 1);
  const day = istDate(ctx.now);
  if (!(await ctx.claim("summary", day))) return res(ctx, "summary", "skipped", "Today's summary was already sent.", 1);
  const ok = await ctx.send({ to: ctx.ownerEmail, ...dailySummary(ctx.site, d, day) });
  if (!ok) { await ctx.release("summary", day); return res(ctx, "summary", "error", "The email could not be sent. It will try again tomorrow.", 1); }
  return res(ctx, "summary", "ok", `Sent to you: ${todo} thing${todo === 1 ? "" : "s"} to look at.`, 1, 1);
}

// ---------- 3. Weekly backup reminder (the file itself is downloaded from the admin: the email sender cannot attach files) ----------
export async function runBackupJob(ctx: Ctx): Promise<JobResult> {
  if (!isSundayIST(ctx.now) && !ctx.force) return res(ctx, "backup", "skipped", "Not Sunday, so nothing to do. The backup note goes out on Sundays.");
  if (ctx.dry) return res(ctx, "backup", "ok", "A backup note would be emailed to you now.", 1);
  if (!ctx.ownerEmail) return res(ctx, "backup", "skipped", "No owner email set. Add OWNER_EMAIL in Vercel.", 1);
  if (!ctx.emailReady) return res(ctx, "backup", "skipped", "Email is not set up yet (Resend key missing).", 1);
  const day = istDate(ctx.now);
  if (!(await ctx.claim("backup", day))) return res(ctx, "backup", "skipped", "Today's backup note was already sent.", 1);
  const ok = await ctx.send({ to: ctx.ownerEmail, ...backupNote(ctx.site, day) });
  if (!ok) { await ctx.release("backup", day); return res(ctx, "backup", "error", "The email could not be sent.", 1); }
  return res(ctx, "backup", "ok", "Backup note emailed to you.", 1, 1);
}

// ---------- 4. Review requests after delivery ----------
export type ReviewRow = { id: string; email: string; name?: string; deliveredAt: string; lines: { name: string }[]; reviewed: boolean; optedOut: boolean };
export type ReviewStore = { delivered(fromISO: string, toISO: string): Promise<ReviewRow[]> };
export const REVIEW_WINDOW_DAYS = 30; // only orders delivered within this long after the wait, so switching it on never mails old customers
export const reviewDue = (r: ReviewRow, afterDays: number, now: number) => {
  const age = now - Date.parse(r.deliveredAt);
  return !!r.email && !r.reviewed && !r.optedOut && age >= afterDays * DAY && age <= (afterDays + REVIEW_WINDOW_DAYS) * DAY;
};
export async function runReviewJob(ctx: Ctx, store: ReviewStore): Promise<JobResult> {
  const a = ctx.cfg.review.afterDays;
  const rows = await store.delivered(new Date(ctx.now - (a + REVIEW_WINDOW_DAYS) * DAY).toISOString(), new Date(ctx.now - a * DAY).toISOString());
  const due = rows.filter((r) => reviewDue(r, a, ctx.now)).sort((x, y) => x.deliveredAt.localeCompare(y.deliveredAt));
  if (ctx.dry) return res(ctx, "review", "ok", due.length ? `${due.length} review request${due.length === 1 ? "" : "s"} would be sent now (not yet sent before).` : "No one is due a review request right now.", Math.min(due.length, capOf(ctx)));
  if (!ctx.emailReady) return res(ctx, "review", "skipped", "Email is not set up yet (Resend key missing).", due.length);
  if (due.length && (!ctx.linksReady || !ctx.reviewUrl(due[0].id))) return res(ctx, "review", "skipped", "CRON_SECRET is not set, so review links cannot be made.", due.length);
  let sent = 0, failed = 0, done = 0;
  for (const r of due) {
    if (sent >= capOf(ctx)) break;
    try {
      if (!(await ctx.claim("review", r.id))) { done++; continue; } // asked already (once per order)
      const link = ctx.reviewUrl(r.id)!, unsub = ctx.unsubUrl(r.email);
      const ok = await ctx.send({ to: r.email, ...reviewRequest(ctx.site, { name: r.name, lines: r.lines }, link, unsub), unsubscribeUrl: unsub });
      if (ok) sent++; else { failed++; await ctx.release("review", r.id); }
    } catch { failed++; }
  }
  const left = due.length - done - sent - failed;
  return res(ctx, "review", failed && !sent ? "error" : "ok", `Sent ${sent}${left > 0 ? ` (limit of ${capOf(ctx)} per run, ${left} more go tomorrow)` : ""}${failed ? `, ${failed} could not be sent` : ""}.`, due.length - done, sent);
}
