"use client";
import { useCallback, useEffect, useState } from "react";
import { inrPaise } from "../../lib/money";
import { Hint } from "./Icons";
import { download, presets, RangePicker } from "./Gst";
import type { Api } from "./AdminViews";

type Say = (t: string, bad?: boolean) => void;
type Row = { id: string; date: string; email: string; totalPaise: number; refundedPaise: number; payId: string; feePaise: number | null; taxPaise: number | null; settlementId: string; utr: string; settledOn: string; status: "settled" | "pending" | "mismatch" | "unknown" | "refunded"; reason: string; expectedNetPaise: number | null; settledNetPaise: number | null };
type Cod = { id: string; date: string; email: string; status: string; amountPaise: number; delivered: boolean; remitted: boolean };
type Rep = { configured: boolean; error: string; checked: number; skipped: number; online: Row[]; cod: Cod[]; truncated: boolean; missing: string[];
  summary: { settled: number; pending: number; mismatch: number; unknown: number; grossPaise: number; feePaise: number; refundPaise: number; expectedNetPaise: number; pendingNetPaise: number; codWaitingPaise: number; codWaiting: number } };
const LABEL = { settled: "Settled", pending: "Pending", mismatch: "Check this", unknown: "Not matched", refunded: "Refunded" } as const;
const TONE = { settled: "ok", pending: "info", mismatch: "bad", unknown: "warn", refunded: "" } as const;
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
  return <div>
    <RangePicker from={from} to={to} set={(f, t) => { setFrom(f); setTo(t); }} />
    <div className="ad-tools"><button className="ad-btn" onClick={load} disabled={busy}>{busy ? "Checking Razorpay…" : "Refresh"}</button><button className="ad-btn" onClick={csv} disabled={!r?.online.length}>Download CSV</button>
      <select className="ad-in" aria-label="Show" value={flt} onChange={(e) => setFlt(e.target.value)}><option value="all">All online orders</option><option value="settled">Settled</option><option value="pending">Pending</option><option value="mismatch">Check this</option><option value="unknown">Not matched</option><option value="refunded">Refunded</option></select></div>
    {err && <p role="alert">{err}</p>}
    {!r && !err && <p className="ad-empty">Loading…</p>}
    {r && s && <>
      {!r.configured && <div className="ad-panel"><h3>Connect Razorpay to compare payouts</h3><p>Add <code>RAZORPAY_KEY_ID</code> and <code>RAZORPAY_KEY_SECRET</code> in Vercel (the same keys the checkout uses), then redeploy. Until then you can still see which online orders were paid, and the cash-on-delivery list below works.</p></div>}
      {r.error && r.configured && <p className="ad-pill warn" role="alert">Razorpay answered with a problem ({r.error}). Some rows may show as not matched. Press Refresh to retry.</p>}
      {r.missing.length > 0 && <p className="ad-pill warn">Some details need the latest database updates (migration 0019): {r.missing.join("; ")}.</p>}
      {r.skipped > 0 && <p className="ad-pill warn">{r.skipped} payments were not checked to keep this quick. Pick a shorter range.</p>}
      {r.truncated && <p className="ad-pill warn">Only the first 5,000 orders are read. Pick a shorter range.</p>}
      <div className="ad-panel"><h3>Online payments</h3>
        <p>{s.settled} settled, {s.pending} pending ({rs(s.pendingNetPaise)} on its way), {s.mismatch} to check, {s.unknown} not matched. Collected {rs(s.grossPaise)}, Razorpay fees and GST on fees {rs(s.feePaise)}, refunds {rs(s.refundPaise)}, expected to reach your bank {rs(s.expectedNetPaise)}.</p>
        <div className="ad-tablewrap"><table><thead><tr><th>Order</th><th>Date</th><th className="num">Gross</th><th className="num">Refunds</th><th className="num">Razorpay fee + GST</th><th className="num">Expected net</th><th>Status</th></tr></thead><tbody>
          {rows.length === 0 && <tr><td colSpan={7} className="ad-empty">No online orders here.</td></tr>}
          {rows.map((o) => <tr key={o.id}><td>{o.id}<br /><small className="ad-mute">{o.email}</small></td><td>{day(o.date)}</td><td className="num">{rs(o.totalPaise)}</td><td className="num">{o.refundedPaise ? rs(o.refundedPaise) : "-"}</td><td className="num">{o.feePaise === null ? "-" : rs(o.feePaise + (o.taxPaise ?? 0))}</td><td className="num">{o.expectedNetPaise === null ? "-" : rs(o.expectedNetPaise)}</td>
            <td><span className={"ad-pill " + TONE[o.status]}>{LABEL[o.status]}</span>{o.settledOn && <><br /><small className="ad-mute">Paid out {day(o.settledOn)}{o.utr ? `, ref ${o.utr}` : ""}</small></>}{(o.status === "mismatch" || o.status === "unknown") && <><br /><small className="ad-mute">{o.reason}</small></>}</td></tr>)}</tbody></table></div>
        <Hint label="What do these mean?">Settled: Razorpay has paid it out and the amount matches. Pending: paid by the customer, payout still to come (usually 2 to 3 working days). Check this: the amounts at Razorpay and in your orders disagree, so look at that payment in the Razorpay dashboard. Fees come from Razorpay and are only available once a payment is captured.</Hint></div>
      <div className="ad-panel" style={{ marginTop: 12 }}><h3>Cash on delivery: waiting for the courier&apos;s payout</h3>
        <p>{s.codWaiting ? `${s.codWaiting} delivered orders, ${rs(s.codWaitingPaise)}, have not been marked as received.` : "Every delivered cash-on-delivery order in these dates is marked as received."} The courier collects the cash and pays it to you later. Tick an order once the money is in your bank.</p>
        <div className="ad-tablewrap"><table><thead><tr><th>Order</th><th>Date</th><th className="num">Cash to receive</th><th>Status</th><th /></tr></thead><tbody>
          {(r.cod.length === 0) && <tr><td colSpan={5} className="ad-empty">No shipped cash-on-delivery orders in these dates.</td></tr>}
          {[...waiting, ...rest].map((c) => <tr key={c.id}><td>{c.id}<br /><small className="ad-mute">{c.email}</small></td><td>{day(c.date)}</td><td className="num">{rs(c.amountPaise)}</td><td>{c.remitted ? <span className="ad-pill ok">Received</span> : c.delivered ? <span className="ad-pill warn">Not received yet</span> : <span className="ad-pill info">On its way</span>}</td>
            <td>{c.delivered && <button className="ad-btn sm" onClick={() => remit(c)}>{c.remitted ? "Undo" : "Mark received"}</button>}</td></tr>)}</tbody></table></div></div>
    </>}
  </div>;
}
