"use client";
import { useCallback, useEffect, useState } from "react";
import { inrPaise } from "../../lib/money";
import { Banknote, Download, Landmark } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DataTable, EmptyState, FilterBar, InlineStatus, SkeletonRows, SkeletonStats, StatCard, StatusPill, type Tone } from "./ui";
import { download, presets, RangePicker } from "./Gst";
import type { Api } from "./AdminViews";

type Say = (t: string, bad?: boolean) => void;
type Row = { id: string; date: string; email: string; totalPaise: number; refundedPaise: number; payId: string; feePaise: number | null; taxPaise: number | null; settlementId: string; utr: string; settledOn: string; status: "settled" | "pending" | "mismatch" | "unknown" | "refunded"; reason: string; expectedNetPaise: number | null; settledNetPaise: number | null };
type Cod = { id: string; date: string; email: string; status: string; amountPaise: number; delivered: boolean; remitted: boolean };
type Rep = { configured: boolean; error: string; checked: number; skipped: number; online: Row[]; cod: Cod[]; truncated: boolean; missing: string[];
  summary: { settled: number; pending: number; mismatch: number; unknown: number; grossPaise: number; feePaise: number; refundPaise: number; expectedNetPaise: number; pendingNetPaise: number; codWaitingPaise: number; codWaiting: number } };
const LABEL = { settled: "Settled", pending: "Pending", mismatch: "Check this", unknown: "Not matched", refunded: "Refunded" } as const;
const UI: Record<Row["status"], { label: string; tone: Tone; hint: string }> = {
  settled: { label: "Paid out", tone: "ok", hint: "Razorpay has sent this money to your bank and the amount matches." },
  pending: { label: "On its way", tone: "info", hint: "The customer has paid. The payout usually lands in 2 to 3 working days." },
  mismatch: { label: "Check this", tone: "bad", hint: "The amount at Razorpay and in your order disagree. Look at that payment in the Razorpay dashboard." },
  unknown: { label: "Not matched", tone: "warn", hint: "Razorpay has no record we could match to this order yet. Press Refresh, or look it up in Razorpay." },
  refunded: { label: "Refunded", tone: "neutral", hint: "This order was refunded to the customer." },
};
const day = (d: string) => (Number.isNaN(Date.parse(d)) ? d : new Date(d).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }));
const f2 = (n: number | null) => (n === null ? "" : (n / 100).toFixed(2));

export default function Settlements({ api, say }: { api: Api; say: Say }) {
  const init = presets()[0];
  const [from, setFrom] = useState(init[1]), [to, setTo] = useState(init[2]);
  const [r, setR] = useState<Rep | null>(null), [err, setErr] = useState(""), [busy, setBusy] = useState(false), [flt, setFlt] = useState<string>("all");
  const load = useCallback(() => {
    setBusy(true); setErr("");
    api(`/api/admin/settlements?from=${from}&to=${to}`, { cache: "no-store" }).then((x) => { setBusy(false); if (x.ok) setR(x.data); else { setR(null); setErr(x.status === 429 ? "Too many refreshes. Wait a minute and try again." : "Could not load settlements. Press Refresh to try again."); } });
  }, [api, from, to]);
  useEffect(load, [load]);
  const rs = (n: number) => (n % 100 === 0 ? inrPaise(n) : "₹" + (n / 100).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 }));

  async function remit(c: Cod) {
    const x = await api("/api/admin/settlements", { method: "POST", body: JSON.stringify({ orderId: c.id, remitted: !c.remitted }) });
    if (!x.ok) return say(x.data?.error === "needs_update" ? "This needs a one-time database update first (migration 0019)." : "Could not save that.", true);
    setR((p) => p && { ...p, cod: p.cod.map((o) => (o.id === c.id ? { ...o, remitted: !o.remitted } : o)), summary: { ...p.summary, codWaiting: p.summary.codWaiting + (c.remitted ? 1 : -1), codWaitingPaise: p.summary.codWaitingPaise + (c.remitted ? c.amountPaise : -c.amountPaise) } });
  }
  function csv() {
    if (!r) return;
    const head = ["Order", "Date", "Customer email", "Razorpay payment", "Status", "Note", "Gross", "Refunded", "Razorpay fee", "GST on fee", "Expected net", "Paid out", "Payout date", "Payout id", "UTR"];
    download(`22north-settlements-${from}-to-${to}.csv`, [head, ...r.online.map((o) => [o.id, o.date, o.email, o.payId, LABEL[o.status], o.reason, f2(o.totalPaise), f2(o.refundedPaise), f2(o.feePaise), f2(o.taxPaise), f2(o.expectedNetPaise), f2(o.settledNetPaise), o.settledOn, o.settlementId, o.utr])]);
  }
  const s = r?.summary, rows = (r?.online ?? []).filter((o) => flt === "all" || o.status === flt);
  const waiting = (r?.cod ?? []).filter((c) => c.delivered && !c.remitted), rest = (r?.cod ?? []).filter((c) => !waiting.includes(c));
  const cnt = (k: Row["status"]) => (r?.online ?? []).filter((o) => o.status === k).length;
  return <div className="p2c-stack">
    <p className="p2c-lede">A payout is when Razorpay sends the money from online orders to your bank, a few working days after the customer pays, minus its fee. Here you can see what has arrived and what is still on its way.</p>
    <RangePicker from={from} to={to} set={(f, t) => { setFrom(f); setTo(t); }} />
    {err && <EmptyState icon={Landmark} title="Could not load your payouts" hint={err} action={<Button onClick={load} disabled={busy}>{busy ? "Checking Razorpay..." : "Try again"}</Button>} />}
    {!r && !err && <><SkeletonStats n={4} /><SkeletonRows rows={4} cols={5} /></>}
    {r && s && <>
      {!r.configured && <InlineStatus tone="info" detail={<>Add <code>RAZORPAY_KEY_ID</code> and <code>RAZORPAY_KEY_SECRET</code> in Vercel (the same keys checkout uses), then redeploy. Until then you can still see which online orders were paid, and the cash on delivery list below works.</>}>Connect Razorpay to see payouts</InlineStatus>}
      {r.error && r.configured && <InlineStatus tone="warn" detail="Some rows may show as not matched. Press Refresh at the top to try again.">Razorpay answered with a problem ({r.error})</InlineStatus>}
      {r.missing.length > 0 && <InlineStatus tone="warn" detail={r.missing.join("; ")}>Some details need the latest database updates (migration 0019)</InlineStatus>}
      {r.skipped > 0 && <InlineStatus tone="warn">{r.skipped} payments were not checked to keep this quick. Pick a shorter range.</InlineStatus>}
      {r.truncated && <InlineStatus tone="warn">Only the first 5,000 orders were read. Pick a shorter range.</InlineStatus>}
      <div className="adx-stats">
        <StatCard label="Customers paid" value={rs(s.grossPaise)} hint={`${r.online.length} online order${r.online.length === 1 ? "" : "s"}`} />
        <StatCard label="Razorpay fees" value={rs(s.feePaise)} hint={s.refundPaise ? `And ${rs(s.refundPaise)} refunded` : "Including GST on the fee"} />
        <StatCard label="Reaches your bank" value={rs(s.expectedNetPaise)} hint="After fees and refunds" />
        <StatCard label="Still on its way" value={rs(s.pendingNetPaise)} hint={s.pending ? `${s.pending} payout${s.pending === 1 ? "" : "s"} to come` : "Nothing waiting"} />
      </div>
      <section className="adx-block" aria-labelledby="po-on">
        <h2 id="po-on">Online payments</h2>
        {r.online.length > 0 && <FilterBar chips={[{ key: "all", label: "All", count: r.online.length }, ...(["settled", "pending", "mismatch", "unknown", "refunded"] as const).filter((k) => cnt(k) > 0 || flt === k).map((k) => ({ key: k, label: UI[k].label, count: cnt(k) }))]} active={flt} onChip={setFlt} right={<Button variant="outline" onClick={csv}><Download size={15} aria-hidden="true" />Download CSV</Button>} />}
        <DataTable<Row> mobileCards rows={rows} rowKey={(o) => o.id}
          empty={<EmptyState icon={Landmark} title={r.online.length ? "Nothing with this status" : "No online payments in these dates"} hint={r.online.length ? "Pick another status above." : "Payouts for online orders will be listed here as customers pay. Try a wider range such as this month."} />}
          columns={[
            { key: "o", header: "Order", primary: true, render: (o) => <><b>{o.id}</b><small className="p2c-sub">{o.email}</small></> },
            { key: "d", header: "Paid on", render: (o) => day(o.date) },
            { key: "g", header: "Customer paid", num: true, render: (o) => rs(o.totalPaise) },
            { key: "rf", header: "Refunded", num: true, render: (o) => (o.refundedPaise ? rs(o.refundedPaise) : "None") },
            { key: "f", header: "Razorpay fee", num: true, render: (o) => (o.feePaise === null ? "Not known yet" : rs(o.feePaise + (o.taxPaise ?? 0))) },
            { key: "n", header: "Reaches you", num: true, render: (o) => (o.expectedNetPaise === null ? "Not known yet" : rs(o.expectedNetPaise)) },
            { key: "s", header: "Status", render: (o) => <><StatusPill tone={UI[o.status].tone} title={UI[o.status].hint}>{UI[o.status].label}</StatusPill>{o.settledOn && <small className="p2c-sub">Paid out {day(o.settledOn)}{o.utr ? `, ref ${o.utr}` : ""}</small>}{(o.status === "mismatch" || o.status === "unknown") && <small className="p2c-sub">{o.reason}</small>}</> },
          ]} />
        <details className="p2c-details"><summary>What do the statuses mean?</summary><dl className="p2c-gloss">{(Object.keys(UI) as Row["status"][]).map((k) => <div key={k}><dt>{UI[k].label}</dt><dd>{UI[k].hint}</dd></div>)}</dl><p className="p2c-mute">Razorpay fees are only known once a payment is captured.</p></details>
      </section>
      <section className="adx-block" aria-labelledby="po-cod">
        <h2 id="po-cod">Cash on delivery</h2>
        <p className="p2c-lede">{s.codWaiting ? `${s.codWaiting} delivered order${s.codWaiting === 1 ? "" : "s"} worth ${rs(s.codWaitingPaise)} still to come from the courier.` : r.cod.length ? "Every delivered cash order in these dates has reached your bank." : "Orders paid in cash at the door will be listed here."} The courier collects the cash and pays it to you later. When the money is in your bank, press Mark received.</p>
        <DataTable<Cod> mobileCards rows={[...waiting, ...rest]} rowKey={(c) => c.id}
          empty={<EmptyState compact icon={Banknote} title="No shipped cash on delivery orders in these dates" hint="They appear here once an order is shipped." />}
          columns={[
            { key: "o", header: "Order", primary: true, render: (c) => <><b>{c.id}</b><small className="p2c-sub">{c.email}</small></> },
            { key: "d", header: "Ordered", render: (c) => day(c.date) },
            { key: "a", header: "Cash to receive", num: true, render: (c) => rs(c.amountPaise) },
            { key: "s", header: "Status", render: (c) => c.remitted ? <StatusPill tone="ok">In your bank</StatusPill> : c.delivered ? <StatusPill tone="warn">Waiting for courier payout</StatusPill> : <StatusPill tone="info">Not delivered yet</StatusPill> },
            { key: "x", header: <span className="sr-only">Action</span>, actions: true, render: (c) => c.delivered ? <Button variant={c.remitted ? "ghost" : "default"} onClick={() => remit(c)}>{c.remitted ? "Undo" : "Mark received"}</Button> : null },
          ]} />
      </section>
    </>}
  </div>;
}
