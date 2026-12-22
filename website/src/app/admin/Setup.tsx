"use client";
import { useCallback, useEffect, useState } from "react";
import type { Api } from "./AdminViews";
import { EmptyState, InlineStatus, SkeletonBar, StatusPill } from "./ui";
import { Button } from "@/components/ui/button";
import { CircleCheck, Circle, ClipboardCheck, Copy, ExternalLink, RefreshCw } from "lucide-react";

type Data = { tables: { name: string; migration: string; label: string; ok: boolean }[]; env: { name: string; label: string; needed: boolean; ok: boolean }[] };
type Where = "vercel" | "supabase";
type Item = { id: string; title: string; why: string; fix: string; where?: Where; essential: boolean; names: string[] };

// Each item gathers the technical settings behind one thing the shop does, so the owner reads "Online payments", not three key names.
const ITEMS: Item[] = [
  { id: "conn", essential: true, title: "Shop database connected", why: "Orders, stock and customers are stored here. Nothing works without it.", fix: "Add these two settings in Vercel, then redeploy.", where: "vercel", names: ["NEXT_PUBLIC_SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY"] },
  { id: "admin", essential: true, title: "Admin sign-in list", why: "Decides who can open this admin. At least one email must be listed so you are never locked out.", fix: "Add your email in Vercel, then redeploy.", where: "vercel", names: ["ADMIN_EMAILS"] },
  { id: "pay", essential: true, title: "Online payments", why: "Lets customers pay by card or UPI, and marks their order paid.", fix: "Copy the three keys from your Razorpay dashboard into Vercel, then redeploy. In Razorpay, Webhooks must send the order.paid event to /api/webhooks/razorpay.", where: "vercel", names: ["RAZORPAY_KEY_ID", "RAZORPAY_KEY_SECRET", "RAZORPAY_WEBHOOK_SECRET"] },
  { id: "mail", essential: true, title: "Order emails", why: "Sends customers their confirmation and tracking, and keeps them from writing to ask where it is.", fix: "Create a key at Resend and add it in Vercel, then redeploy.", where: "vercel", names: ["RESEND_API_KEY"] },
  { id: "jobs", essential: true, title: "Scheduled jobs and secure links", why: "Runs reminders in the background and signs the review and unsubscribe links in emails.", fix: "Add any long random text as this setting in Vercel, then redeploy.", where: "vercel", names: ["CRON_SECRET"] },
  { id: "alerts", essential: false, title: "New-order alerts to you", why: "Emails you when an order comes in, so you do not have to keep checking.", fix: "Add the email you want alerts at.", where: "vercel", names: ["OWNER_EMAIL"] },
  { id: "zones", essential: false, title: "Delivery charge by area", why: "Needs your studio pincode to work out each customer's zone. Without it every order is charged as the furthest zone.", fix: "Add your studio pincode.", where: "vercel", names: ["DELHIVERY_PICKUP_PINCODE"] },
  { id: "courier", essential: false, title: "Book courier shipments from here", why: "Press Ship and get the tracking number without opening the courier website. You can still ship by hand.", fix: "Add your Delhivery details.", where: "vercel", names: ["DELHIVERY_TOKEN", "DELHIVERY_PICKUP_NAME", "DELHIVERY_WEBHOOK_AUTH"] },
  { id: "shadowfax", essential: false, title: "Compare Shadowfax with Delhivery (optional)", why: "Adds Shadowfax as a second courier. On a packed order you see both prices and pick one. Skip it and everything keeps using Delhivery.", fix: "Ask Shadowfax for these details and add them in Vercel. Also run the small database update 0027_courier.", where: "vercel", names: ["SHADOWFAX_TOKEN", "SHADOWFAX_BASE_URL", "SHADOWFAX_PICKUP_NAME", "SHADOWFAX_PICKUP_PHONE", "SHADOWFAX_PICKUP_ADDRESS", "SHADOWFAX_PICKUP_CITY", "SHADOWFAX_PICKUP_STATE", "SHADOWFAX_WEBHOOK_AUTH"] },
  { id: "cod", essential: false, title: "Phone check for cash on delivery", why: "Confirms the customer's phone before a cash order, which cuts fake orders.", fix: "Add any long random text as this setting.", where: "vercel", names: ["OTP_SECRET"] },
  { id: "gst", essential: false, title: "GST details on invoices", why: "Puts your GSTIN and address on every invoice, as the law expects once you are registered.", fix: "Add your GSTIN and registered address.", where: "vercel", names: ["BUSINESS_GSTIN", "BUSINESS_ADDRESS"] },
  { id: "contact", essential: false, title: "Phone and studio address on the site", why: "Lets customers reach you and builds trust.", fix: "Add them in Vercel.", where: "vercel", names: ["NEXT_PUBLIC_PHONE", "NEXT_PUBLIC_STUDIO_ADDRESS"] },
  { id: "team", essential: false, title: "Helpers with limited access", why: "A simple list of people who can pack and answer messages. The Team screen is the easier way.", fix: "Optional. Use the Team screen instead.", names: ["STAFF_EMAILS"] },
  { id: "errors", essential: false, title: "Error reports", why: "Tells the developer if something breaks on the shop.", fix: "Optional. Add the key your developer gives you.", where: "vercel", names: ["SENTRY_DSN"] },
];
const LINK: Record<Where, { href: string; label: string }> = { vercel: { href: "https://vercel.com/dashboard", label: "Open Vercel" }, supabase: { href: "https://supabase.com/dashboard", label: "Open Supabase" } };

export default function Setup({ api }: { api: Api }) {
  const [d, setD] = useState<Data | null>(null), [err, setErr] = useState(false), [busy, setBusy] = useState(false), [copied, setCopied] = useState("");
  const run = useCallback(() => { setBusy(true); return api("/api/admin/setup", { cache: "no-store" }).then((r) => { if (r.ok) { setD(r.data); setErr(false); } else setErr(true); setBusy(false); }); }, [api]);
  useEffect(() => { run(); }, [run]);
  async function copy(text: string, id: string) { try { await navigator.clipboard.writeText(text); setCopied(id); setTimeout(() => setCopied(""), 2000); } catch { /* clipboard blocked */ } }

  if (err) return <EmptyState icon={ClipboardCheck} title="Could not run the check" hint="Check your connection, then try again." action={<Button onClick={run}>Try again</Button>} />;
  if (!d) return <div className="adx-set-sk" aria-busy="true" aria-label="Checking"><SkeletonBar h={110} /><SkeletonBar h={70} /><SkeletonBar h={70} /><SkeletonBar h={70} /></div>;

  const known = new Set(ITEMS.flatMap((i) => i.names));
  const items: (Item & { done: boolean; missing: string[] })[] = ITEMS.map((i) => { const missing = i.names.filter((n) => d.env.find((e) => e.name === n)?.ok === false); return { ...i, missing, done: missing.length === 0 }; });
  const lateMigrations = [...new Set(d.tables.filter((t) => !t.ok).map((t) => t.migration))];
  const otherMissing = d.env.filter((e) => e.needed && !e.ok && !known.has(e.name)).map((e) => e.name);
  // The database tables are a checklist item of their own, written the same way.
  const dbItem = { id: "tables", essential: true, title: "Shop database tables created", why: "The tables hold your orders, stock, coupons and settings. A missing one switches that feature off.", fix: lateMigrations.length ? `In Supabase, open the SQL editor and run ${lateMigrations.join(", ")}, in that order.` : "", where: "supabase" as Where, names: [], missing: lateMigrations, done: lateMigrations.length === 0 };
  const all = [dbItem, ...items, ...(otherMissing.length ? [{ id: "other", essential: true, title: "Other required settings", why: "The shop needs these to run.", fix: "Add them in Vercel, then redeploy.", where: "vercel" as Where, names: otherMissing, missing: otherMissing, done: false }] : [])];
  const must = all.filter((i) => i.essential), nice = all.filter((i) => !i.essential);
  const mustDone = must.filter((i) => i.done).length, niceDone = nice.filter((i) => i.done).length;
  const ready = mustDone === must.length;
  const pct = Math.round((mustDone / must.length) * 100);

  const row = (i: (typeof all)[number]) => <li key={i.id} className={"adx-check" + (i.done ? " done" : "")}>
    <span className="adx-check-ic" aria-hidden="true">{i.done ? <CircleCheck size={22} strokeWidth={1.8} /> : <Circle size={22} strokeWidth={1.6} />}</span>
    <div className="adx-check-body">
      <div className="adx-check-top"><b>{i.title}</b>{i.done ? <StatusPill tone="ok">Done</StatusPill> : i.essential ? <StatusPill tone="warn">To do</StatusPill> : <StatusPill>Optional</StatusPill>}</div>
      <p className="adx-check-why">{i.why}</p>
      {!i.done && <div className="adx-check-fix">
        <p>{i.fix}{i.missing.length > 0 && i.id !== "tables" && <> Still to add: {i.missing.map((m, k) => <span key={m}>{k > 0 && ", "}<code>{m}</code></span>)}.</>}</p>
        <div className="adx-check-acts">
          {i.where && <Button asChild variant="outline" size="sm"><a href={LINK[i.where].href} target="_blank" rel="noreferrer">{LINK[i.where].label}<ExternalLink size={13} aria-hidden="true" /></a></Button>}
          {i.missing.length > 0 && <Button type="button" variant="outline" size="sm" onClick={() => copy(i.missing.join(i.id === "tables" ? ", " : "\n"), i.id)}><Copy size={13} aria-hidden="true" />{copied === i.id ? "Copied" : i.id === "tables" ? "Copy file names" : "Copy names"}</Button>}
        </div></div>}
    </div>
  </li>;

  return <div className="adx-setup">
    <div className="ad-panel adx-prog">
      <div className="adx-prog-top">
        <div><h2>{ready ? "You are ready to take orders" : `${mustDone} of ${must.length} essential steps done`}</h2>
          <p>{ready ? "Everything the shop needs to go live is connected." : "Finish these before you share the shop. Each one says what it does and how to fix it."}{nice.length > 0 && ` ${niceDone} of ${nice.length} nice-to-haves done.`}</p></div>
        <Button type="button" variant="outline" onClick={run} disabled={busy}><RefreshCw size={15} aria-hidden="true" />{busy ? "Checking…" : "Check again"}</Button>
      </div>
      <div className="adx-meter" role="progressbar" aria-valuemin={0} aria-valuemax={must.length} aria-valuenow={mustDone} aria-label="Essential steps done"><i style={{ width: pct + "%" }} /></div>
      {ready && <InlineStatus tone="ok">Payments, emails and your database are all connected</InlineStatus>}
    </div>

    <section className="adx-checkgroup" aria-labelledby="su-must"><div className="adx-checkgroup-h"><h2 id="su-must">Essential before launch</h2><span>{mustDone} of {must.length}</span></div>
      <ul className="adx-checks">{[...must].sort((a, b) => Number(a.done) - Number(b.done)).map(row)}</ul></section>

    <section className="adx-checkgroup" aria-labelledby="su-nice"><div className="adx-checkgroup-h"><h2 id="su-nice">Nice to have</h2><span>{niceDone} of {nice.length}</span></div>
      <p className="adx-checkgroup-d">None of these stop you selling. Add them when you are ready.</p>
      <ul className="adx-checks">{[...nice].sort((a, b) => Number(a.done) - Number(b.done)).map(row)}</ul></section>

    <details className="adx-tech"><summary>Technical details: every table and setting</summary>
      <div className="adx-tech-body">
        <table className="adx-table"><thead><tr><th scope="col">Feature</th><th scope="col">Table</th><th scope="col">Status</th></tr></thead><tbody>{d.tables.map((t) => <tr key={t.name}><td>{t.label}</td><td><code>{t.name}</code></td><td>{t.ok ? "Ready" : `Missing, run ${t.migration}`}</td></tr>)}</tbody></table>
        <table className="adx-table"><thead><tr><th scope="col">Setting</th><th scope="col">What it does</th><th scope="col">Status</th></tr></thead><tbody>{d.env.map((e) => <tr key={e.name}><td><code>{e.name}</code></td><td>{e.label}</td><td>{e.ok ? "Set" : e.needed ? "Missing" : "Not set (optional)"}</td></tr>)}</tbody></table>
      </div></details>
  </div>;
}
