"use client";
import { useCallback, useEffect, useState } from "react";
import { Download, Eye, Play, Zap } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Api } from "./AdminViews";
import { EmptyState, Field, InlineStatus, SkeletonBar, StatusPill, useConfirm, type Tone } from "./ui";
import { DEFAULT_AUTO, type AutoConfig, type JobKey, type JobResult } from "../../server/automations";
import { zipFiles } from "../../server/zip";
import EmailResults from "./EmailResults";

type Data = { config: AutoConfig; runs: Partial<Record<JobKey, JobResult>>; coupons: string[]; canEdit: boolean; tableReady: boolean; emailReady: boolean; ownerSet: boolean; cronSecretSet: boolean };
const when = (iso: string) => new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
const RESULT: Record<JobResult["status"], { tone: Tone; word: string }> = { ok: { tone: "ok", word: "Worked" }, skipped: { tone: "neutral", word: "Nothing to do" }, error: { tone: "bad", word: "Problem" }, off: { tone: "neutral", word: "Off" } };
const ERR: Record<string, string> = { switched_off: "Switch it on first.", forbidden: "Only the owner can do this.", invalid: "Could not do that. Try again." };

// Six helpers that work in the background once a day. Each is off until you switch it on here.
export default function Automations({ api, say }: { api: Api; say: (t: string, bad?: boolean) => void }) {
  const ask = useConfirm();
  const [d, setD] = useState<Data | null>(null), [cfg, setCfg] = useState<AutoConfig>(DEFAULT_AUTO), [busy, setBusy] = useState(""), [failed, setFailed] = useState(false), [preview, setPreview] = useState<Partial<Record<JobKey, JobResult>>>({}), [dirty, setDirty] = useState(false);
  const load = useCallback(() => { api("/api/admin/automations", { cache: "no-store" }).then((r) => { if (r.ok) { setD(r.data); setCfg(r.data.config); setDirty(false); setFailed(false); } else setFailed(true); }); }, [api]);
  useEffect(load, [load]);
  if (failed && !d) return <EmptyState icon={Zap} title="Could not load automations" hint="Only the owner can open this screen. Check your connection, then try again." action={<Button onClick={load}>Try again</Button>} />;
  if (!d) return <div className="au-stack" aria-busy="true" aria-label="Loading"><SkeletonBar h={110} /><SkeletonBar h={110} /><SkeletonBar h={110} /><SkeletonBar h={110} /></div>;

  const edit = <K extends JobKey>(k: K, v: Partial<AutoConfig[K]>) => { setCfg({ ...cfg, [k]: { ...cfg[k], ...v } }); setDirty(true); };
  async function save(next: AutoConfig, msg: string) {
    setBusy("save"); const r = await api("/api/admin/automations", { method: "PUT", body: JSON.stringify(next) }); setBusy("");
    if (r.ok) { setCfg(r.data.config); setD((x) => x && { ...x, config: r.data.config }); setDirty(false); say(msg); } else say("Could not save. Try again.", true);
  }
  const flip = (k: JobKey, on: boolean) => { const next = { ...cfg, [k]: { ...cfg[k], on } }; setCfg(next); save(next, on ? "Switched on. It runs every morning." : "Switched off."); };
  async function run(job: JobKey, dry: boolean) {
    if (!dry && !ask(job === "backup" ? "Email yourself the backup note now?" : "Send these emails now? Each person is only emailed once.")) return;
    setBusy(job + (dry ? "-p" : "-r")); const r = await api("/api/admin/automations", { method: "POST", body: JSON.stringify({ job, dry }) }); setBusy("");
    if (!r.ok) return say(ERR[r.data?.error] ?? "Could not run it. Try again.", true);
    if (dry) setPreview((p) => ({ ...p, [job]: r.data.result })); else { setPreview((p) => ({ ...p, [job]: undefined })); setD((x) => x && { ...x, runs: r.data.runs }); }
    say(r.data.result.note, r.data.result.status === "error");
  }
  async function backup() {
    setBusy("backup"); const r = await api("/api/admin/backup", { cache: "no-store" }); setBusy("");
    if (!r.ok) return say("Could not prepare the backup. Try again.", true);
    const zip = zipFiles(r.data.files.map((f: { name: string; csv: string }) => ({ name: f.name, data: f.csv }))), a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([zip as BlobPart], { type: "application/zip" })); a.download = `22north-backup-${new Date().toISOString().slice(0, 10)}.zip`; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    say("Backup downloaded. Keep it somewhere safe.");
  }

  const card = (k: JobKey, title: string, what: string, fields: React.ReactNode, needs: string | null, extra?: React.ReactNode) => {
    const last = d.runs[k], pv = preview[k], on = cfg[k].on, locked = !d.canEdit || busy === "save";
    return <section className="adx-block au-card" aria-labelledby={`au-${k}`}>
      <div className="au-head">
        <div><h2 id={`au-${k}`}>{title}</h2><p>{what}</p></div>
        <label className="au-sw"><span>{on ? "On" : "Off"}</span><input type="checkbox" className="adx-switch" role="switch" aria-label={`${title}: ${on ? "on" : "off"}`} checked={on} disabled={locked} onChange={(e) => flip(k, e.target.checked)} /></label>
      </div>
      {needs && <p className="au-need">{needs}</p>}
      {fields && <div className="au-fields">{fields}</div>}
      <div className="au-last">
        {last ? <><StatusPill tone={RESULT[last.status].tone}>{RESULT[last.status].word}</StatusPill><span>Last run {when(last.at)}. {last.note}</span></> : <span className="au-mute">Has not run yet.</span>}
      </div>
      {pv && <p className="au-preview" role="status"><b>Preview:</b> {pv.note}</p>}
      <div className="au-acts">
        <Button variant="outline" disabled={!!busy} onClick={() => run(k, true)}><Eye size={15} aria-hidden="true" />{busy === k + "-p" ? "Checking..." : "Preview"}</Button>
        <Button disabled={!!busy || !on || !d.canEdit} onClick={() => run(k, false)} title={on ? undefined : "Switch it on first"}><Play size={15} aria-hidden="true" />{busy === k + "-r" ? "Running..." : "Run now"}</Button>
        {extra}
      </div>
    </section>;
  };
  const num = (v: number, set: (n: number) => void, min: number, max: number) => <input className="ad-in" type="number" min={min} max={max} step={1} value={v} disabled={!d.canEdit} onChange={(e) => set(Number(e.target.value))} />;

  return <div className="au-stack">
    <p className="p2c-lede">Six small helpers that run by themselves every morning (about 8am). They are all off until you switch them on. None of them ever emails the same person twice, anyone who unsubscribed is left out, and each sends at most 20 emails a run.</p>
    {!d.canEdit && <InlineStatus tone="warn" detail="Connect the database (see Setup checklist), then come back.">Automations cannot be saved yet</InlineStatus>}
    {d.canEdit && !d.tableReady && <InlineStatus tone="warn" detail="In Supabase, open the SQL editor and run 0029_automations. Until then nothing is sent.">One database update is missing</InlineStatus>}
    {!d.cronSecretSet && <InlineStatus tone="warn" detail="Add CRON_SECRET in Vercel (any long random text) and redeploy. Without it the morning run cannot start and email links cannot be signed.">The morning run is not set up</InlineStatus>}
    {!d.emailReady && <InlineStatus tone="warn" detail="Add the Resend key in Vercel. Until then no automation can email.">Email is not set up yet</InlineStatus>}

    {card("cart", "Cart reminders", "Emails people who typed their email at checkout and left, to remind them about their bag. Never to anyone who has ordered since or unsubscribed.",
      <>
        <Field label="Send the first reminder after (hours)" hint="Between 1 and 72. Default 24.">{num(cfg.cart.afterHours, (n) => edit("cart", { afterHours: n }), 1, 72)}</Field>
        <label className="adx-switchrow"><span><b>Send a second reminder</b><small>Two days after the first. Sent only once.</small></span><input type="checkbox" className="adx-switch" role="switch" checked={cfg.cart.second} disabled={!d.canEdit} onChange={(e) => edit("cart", { second: e.target.checked })} /></label>
        {cfg.cart.second && <Field label="Add a discount code to the second reminder (optional)" hint="Pick one you already made under Coupons. Nothing is created for you."><select className="ad-in" value={cfg.cart.code} disabled={!d.canEdit} onChange={(e) => edit("cart", { code: e.target.value })}><option value="">No code</option>{d.coupons.map((c) => <option key={c}>{c}</option>)}{cfg.cart.code && !d.coupons.includes(cfg.cart.code) && <option>{cfg.cart.code}</option>}</select></Field>}
        {dirty && <div className="au-save"><Button disabled={busy === "save" || !d.canEdit} onClick={() => save(cfg, "Saved.")}>{busy === "save" ? "Saving..." : "Save changes"}</Button></div>}
      </>, "Needs CRON_SECRET and the Resend key. While this is off, the older once-a-day reminder keeps working as before.")}

    {card("summary", "Morning summary", "One email to you each morning: orders to pack and ship, cash on delivery to confirm, returns, unanswered messages, low stock and yesterday's sales.",
      <>
        <label className="adx-switchrow"><span><b>Email me even when nothing needs me</b><small>Off: no email on quiet days.</small></span><input type="checkbox" className="adx-switch" role="switch" checked={cfg.summary.always} disabled={!d.canEdit} onChange={(e) => edit("summary", { always: e.target.checked })} /></label>
        {dirty && <div className="au-save"><Button disabled={busy === "save" || !d.canEdit} onClick={() => save(cfg, "Saved.")}>{busy === "save" ? "Saving..." : "Save changes"}</Button></div>}
      </>, d.ownerSet ? null : "Needs OWNER_EMAIL in Vercel, so it knows where to send.")}

    {card("backup", "Weekly backup", "On Sundays it emails you a reminder to download a backup: orders, customers, products and coupons as spreadsheets in one file. You can also download one any time.", null,
      d.ownerSet ? null : "Needs OWNER_EMAIL in Vercel, so it knows where to send the reminder.",
      <Button variant="outline" disabled={!!busy || !d.canEdit} onClick={backup}><Download size={15} aria-hidden="true" />{busy === "backup" ? "Preparing..." : "Download backup"}</Button>)}

    {card("review", "Review requests", "A week after an order is delivered, emails the customer a link to review it. Once per order, never if they already reviewed or unsubscribed.",
      <>
        <Field label="Wait this many days after delivery" hint="Between 3 and 30. Default 7. Only orders delivered in the last 30 days after that are asked, so switching it on never emails old customers.">{num(cfg.review.afterDays, (n) => edit("review", { afterDays: n }), 3, 30)}</Field>
        {dirty && <div className="au-save"><Button disabled={busy === "save" || !d.canEdit} onClick={() => save(cfg, "Saved.")}>{busy === "save" ? "Saving..." : "Save changes"}</Button></div>}
      </>, "Needs CRON_SECRET and the Resend key. The date is when the order was marked delivered.")}
    {card("refill", "Refill reminders", "Candles and incense run out. A few weeks after one is delivered, emails the customer once, with a button to buy it again. Never if they have ordered since, or unsubscribed. Home decor is left out.",
      <>
        <Field label="Candles: remind after this many days" hint="Between 7 and 90. Default 25. A Stone Candle burns about 30 hours.">{num(cfg.refill.candleDays, (n) => edit("refill", { candleDays: n }), 7, 90)}</Field>
        <Field label="Incense and dhoop: remind after this many days" hint="Between 7 and 90. Default 20. If an order has both, the sooner one counts. Only orders that reach this point in the last 30 days are asked, so switching it on never emails old customers.">{num(cfg.refill.incenseDays, (n) => edit("refill", { incenseDays: n }), 7, 90)}</Field>
        {dirty && <div className="au-save"><Button disabled={busy === "save" || !d.canEdit} onClick={() => save(cfg, "Saved.")}>{busy === "save" ? "Saving..." : "Save changes"}</Button></div>}
      </>, "Needs CRON_SECRET and the Resend key. The date is when the order was marked delivered.")}
    {card("winback", "Win-back note", "One gentle email to someone whose last order was a couple of months ago and who has not ordered since. No discount, just a way back to Buy again. Once per order, never if they unsubscribed.",
      <>
        <Field label="Wait this many days after delivery" hint="Between 30 and 180. Default 60. Only orders that reach this point in the last 30 days are asked, so switching it on never emails old customers.">{num(cfg.winback.afterDays, (n) => edit("winback", { afterDays: n }), 30, 180)}</Field>
        {dirty && <div className="au-save"><Button disabled={busy === "save" || !d.canEdit} onClick={() => save(cfg, "Saved.")}>{busy === "save" ? "Saving..." : "Save changes"}</Button></div>}
      </>, "Needs CRON_SECRET and the Resend key. The date is when the order was marked delivered.")}
    <EmailResults api={api} />
  </div>;
}
