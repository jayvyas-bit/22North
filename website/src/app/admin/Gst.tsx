"use client";
import { useCallback, useEffect, useState } from "react";
import { csvCell } from "./csv";
import { inrPaise } from "../../lib/money";
import { Hint } from "./Icons";
import type { Api } from "./AdminViews";

type Tax = { taxable: number; cgst: number; sgst: number; igst: number };
type Inv = { invoiceNo: string; orderId: string; date: string; state: string; within: boolean; method: string; grossPaise: number; refundPaise: number; netPaise: number; shippingGrossPaise: number; rate: number } & Tax;
type Hsn = { hsn: string; what: string; qty: number; rate: number; grossPaise: number } & Tax;
type Report = {
  rate: number; sellerState: string; gstin: string; orders: number; invoices: Inv[]; byHsn: Hsn[]; byRate: ({ rate: number; grossPaise: number } & Tax)[];
  totals: { grossPaise: number; refundPaise: number; netPaise: number } & Tax; shipping: { grossPaise: number } & Tax;
  invoiceRange: { first: string; last: string; withoutNumber: number }; refundedOrders: number; truncated: boolean; missing: string[];
};

const pad = (n: number) => String(n).padStart(2, "0");
const ymd = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
/** Quick ranges an accountant asks for. Financial year runs April to March. */
export function presets(now = new Date()): [string, string, string][] {
  const y = now.getFullYear(), m = now.getMonth(), fy = m >= 3 ? y : y - 1;
  return [
    ["This month", ymd(new Date(y, m, 1)), ymd(now)],
    ["Last month", ymd(new Date(y, m - 1, 1)), ymd(new Date(y, m, 0))],
    [`FY ${fy}-${pad((fy + 1) % 100)}`, `${fy}-04-01`, ymd(now) < `${fy + 1}-03-31` ? ymd(now) : `${fy + 1}-03-31`],
    [`FY ${fy - 1}-${pad(fy % 100)}`, `${fy - 1}-04-01`, `${fy}-03-31`],
  ];
}
export function download(name: string, lines: string[][]) {
  const blob = new Blob(["﻿" + lines.map((l) => l.map(csvCell).join(",")).join("\n")], { type: "text/csv" });
  const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
export function RangePicker({ from, to, set }: { from: string; to: string; set: (f: string, t: string) => void }) {
  return <div className="ad-tools">
    <span className="ad-range"><label className="ad-lab" htmlFor="rg-from">From</label><input id="rg-from" className="ad-in" type="date" value={from} max={to} onChange={(e) => e.target.value && set(e.target.value, to)} /></span>
    <span className="ad-range"><label className="ad-lab" htmlFor="rg-to">To</label><input id="rg-to" className="ad-in" type="date" value={to} min={from} onChange={(e) => e.target.value && set(from, e.target.value)} /></span>
    {presets().map(([l, f, t]) => <button key={l} type="button" className="ad-chip" aria-pressed={from === f && to === t} onClick={() => set(f, t)}>{l}</button>)}
  </div>;
}
const day = (d: string) => (Number.isNaN(Date.parse(d)) ? d : new Date(d).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }));
const f2 = (n: number) => (n / 100).toFixed(2);

export default function Gst({ api }: { api: Api }) {
  const init = presets()[1]; // last month is what is usually filed
  const [from, setFrom] = useState(init[1]), [to, setTo] = useState(init[2]);
  const [r, setR] = useState<Report | null>(null), [err, setErr] = useState(""), [busy, setBusy] = useState(false);
  const load = useCallback(() => {
    setBusy(true); setErr("");
    api(`/api/admin/gst?from=${from}&to=${to}`, { cache: "no-store" }).then((x) => { setBusy(false); if (x.ok) setR(x.data); else { setR(null); setErr("Could not load the GST report. Check the dates and press Refresh."); } });
  }, [api, from, to]);
  useEffect(load, [load]);
  const rs = (n: number) => (n % 100 === 0 ? inrPaise(n) : "₹" + (n / 100).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 }));

  function register() {
    if (!r) return;
    const head = ["Invoice no", "Order", "Invoice date", "Customer state", "Supply", "Payment", "Taxable value", "Rate %", "CGST", "SGST", "IGST", "Invoice value", "Refunded (credit note)", "Net invoice value", "of which delivery (incl. GST)"];
    download(`22north-gst-invoices-${from}-to-${to}.csv`, [head, ...r.invoices.map((i) => [i.invoiceNo || "(not issued yet)", i.orderId, i.date, i.state, i.within ? "Intra-state" : "Inter-state", i.method === "cod" ? "COD" : "Online", f2(i.taxable), String(i.rate), f2(i.cgst), f2(i.sgst), f2(i.igst), f2(i.grossPaise), f2(i.refundPaise), f2(i.netPaise), f2(i.shippingGrossPaise)])]);
  }
  function summary() {
    if (!r) return;
    const head = ["Section", "HSN / SAC", "Description", "Quantity", "Rate %", "Taxable value", "CGST", "SGST", "IGST", "Total tax", "Value incl. GST"];
    const line = (sec: string, h: string, what: string, q: string, rate: string, t: Tax, gross: number) => [sec, h, what, q, rate, f2(t.taxable), f2(t.cgst), f2(t.sgst), f2(t.igst), f2(t.cgst + t.sgst + t.igst), f2(gross)];
    download(`22north-gst-summary-${from}-to-${to}.csv`, [head,
      ...r.byHsn.map((h) => line("By HSN / SAC", h.hsn, h.what, h.qty ? String(h.qty) : "", String(h.rate), h, h.grossPaise)),
      ...r.byRate.map((x) => line("By GST rate", "", "All supplies", "", String(x.rate), x, x.grossPaise)),
      line("Delivery and COD fee", "", "Included above", "", String(r.rate), r.shipping, r.shipping.grossPaise),
      line("Total (after refunds)", "", `${r.orders} invoices`, "", "", r.totals, r.totals.netPaise),
      ["Invoice range", r.invoiceRange.first, r.invoiceRange.last, "", "", "", "", "", "", "", ""],
    ]);
  }
  const t = r?.totals, tax = (x: Tax) => x.cgst + x.sgst + x.igst;
  return <div>
    <RangePicker from={from} to={to} set={(f, t2) => { setFrom(f); setTo(t2); }} />
    <div className="ad-tools"><button className="ad-btn" onClick={load} disabled={busy}>{busy ? "Loading…" : "Refresh"}</button><button className="ad-btn pri" onClick={register} disabled={!r?.invoices.length}>Download invoice register (CSV)</button><button className="ad-btn" onClick={summary} disabled={!r?.invoices.length}>Download summary (CSV)</button></div>
    <p className="ad-mute" style={{ fontSize: 13 }}>Counted: online orders once paid, and cash-on-delivery orders once you have confirmed them or sent them out. Cancelled, fully refunded and unpaid orders are left out; partial refunds are taken off as credit notes.</p>
    {err && <p role="alert">{err}</p>}
    {r?.missing.length ? <p className="ad-pill warn">Some details are missing until the latest database updates are run: {r.missing.join("; ")}.</p> : null}
    {r?.truncated && <p className="ad-pill warn">Only the first 5,000 orders are read. Pick a shorter range.</p>}
    {!r && !err && <p className="ad-empty">Loading…</p>}
    {r && t && <>
      <div className="ad-panel"><h3>Summary</h3>
        <p>{r.orders} invoices from {r.sellerState}{r.gstin ? `, GSTIN ${r.gstin}` : ""}. Invoice numbers {r.invoiceRange.first ? `${r.invoiceRange.first} to ${r.invoiceRange.last}` : "have not been issued for these orders yet"}{r.invoiceRange.withoutNumber > 0 && r.invoiceRange.first ? `; ${r.invoiceRange.withoutNumber} have no number yet (the number is created when the customer or you first open the invoice)` : ""}.</p>
        <div className="ad-tablewrap"><table><thead><tr><th>After refunds</th><th className="num">Amount</th></tr></thead><tbody>
          <tr><td>Invoice value</td><td className="num">{rs(t.grossPaise)}</td></tr>
          <tr><td>Credit notes (refunds){r.refundedOrders ? ` on ${r.refundedOrders} orders` : ""}</td><td className="num">{rs(t.refundPaise)}</td></tr>
          <tr><td>Net value incl. GST</td><td className="num">{rs(t.netPaise)}</td></tr>
          <tr><td>Taxable value</td><td className="num">{rs(t.taxable)}</td></tr>
          <tr><td>CGST</td><td className="num">{rs(t.cgst)}</td></tr><tr><td>SGST</td><td className="num">{rs(t.sgst)}</td></tr><tr><td>IGST</td><td className="num">{rs(t.igst)}</td></tr>
          <tr><td><b>Total GST</b></td><td className="num"><b>{rs(tax(t))}</b></td></tr></tbody></table></div>
        <Hint label="How this is worked out">Prices include GST, so tax is worked back from what the customer paid, as on the invoice. Orders delivered to {r.sellerState} are split into CGST and SGST; all others are IGST. Discounts are spread across the goods. Your accountant should confirm the HSN codes and the {r.rate}% rate.</Hint></div>
      <div className="ad-panel" style={{ marginTop: 12 }}><h3>By HSN / SAC code</h3><div className="ad-tablewrap"><table><thead><tr><th>Code</th><th>What</th><th className="num">Qty</th><th className="num">Rate</th><th className="num">Taxable</th><th className="num">CGST</th><th className="num">SGST</th><th className="num">IGST</th></tr></thead><tbody>
        {r.byHsn.length === 0 && <tr><td colSpan={8} className="ad-empty">No sales in these dates.</td></tr>}
        {r.byHsn.map((h) => <tr key={h.hsn + h.what}><td>{h.hsn}</td><td>{h.what}</td><td className="num">{h.qty || ""}</td><td className="num">{h.rate}%</td><td className="num">{rs(h.taxable)}</td><td className="num">{rs(h.cgst)}</td><td className="num">{rs(h.sgst)}</td><td className="num">{rs(h.igst)}</td></tr>)}</tbody></table></div></div>
      <div className="ad-panel" style={{ marginTop: 12 }}><h3>By GST rate</h3><div className="ad-tablewrap"><table><thead><tr><th className="num">Rate</th><th className="num">Taxable</th><th className="num">CGST</th><th className="num">SGST</th><th className="num">IGST</th></tr></thead><tbody>
        {r.byRate.map((x) => <tr key={x.rate}><td className="num">{x.rate}%</td><td className="num">{rs(x.taxable)}</td><td className="num">{rs(x.cgst)}</td><td className="num">{rs(x.sgst)}</td><td className="num">{rs(x.igst)}</td></tr>)}</tbody></table></div>
        <p className="ad-mute" style={{ fontSize: 13 }}>Delivery charges and the pay-on-delivery fee are a service (SAC 996812) taxed at the same rate: {rs(r.shipping.taxable)} taxable, {rs(tax(r.shipping))} GST, included in the tables above.</p></div>
      <div className="ad-panel" style={{ marginTop: 12 }}><h3>Invoices</h3><div className="ad-tablewrap"><table><thead><tr><th>Invoice</th><th>Date</th><th>State</th><th className="num">Taxable</th><th className="num">CGST</th><th className="num">SGST</th><th className="num">IGST</th><th className="num">Net total</th></tr></thead><tbody>
        {r.invoices.length === 0 && <tr><td colSpan={8} className="ad-empty">No invoices in these dates.</td></tr>}
        {r.invoices.slice(0, 200).map((i) => <tr key={i.orderId}><td>{i.invoiceNo || <span className="ad-mute">{i.orderId}</span>}{i.refundPaise > 0 && <> <span className="ad-pill info">Refund {rs(i.refundPaise)}</span></>}</td><td>{day(i.date)}</td><td>{i.state}</td><td className="num">{rs(i.taxable)}</td><td className="num">{rs(i.cgst)}</td><td className="num">{rs(i.sgst)}</td><td className="num">{rs(i.igst)}</td><td className="num">{rs(i.netPaise)}</td></tr>)}</tbody></table></div>
        {r.invoices.length > 200 && <p className="ad-mute" style={{ fontSize: 13 }}>Showing the first 200. The CSV has all {r.invoices.length}.</p>}</div>
    </>}
  </div>;
}
