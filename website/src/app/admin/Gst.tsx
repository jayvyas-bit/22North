"use client";
import { useCallback, useEffect, useState } from "react";
import { csvCell } from "./csv";
import { inrPaise } from "../../lib/money";
import { Download, FileText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DataTable, EmptyState, InlineStatus, SkeletonRows, SkeletonStats, StatCard, StatusPill } from "./ui";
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
/** Extra quick ranges for reports, on top of the filing presets. */
export function recentRanges(now = new Date()): [string, string, string][] {
  const back = (n: number) => { const d = new Date(now); d.setDate(d.getDate() - n + 1); return ymd(d); };
  return [["Last 7 days", back(7), ymd(now)], ["Last 30 days", back(30), ymd(now)]];
}
const monthEnd = (ym: string) => { const [y, m] = ym.split("-").map(Number); return ymd(new Date(y, m, 0)); };
/** Choose the dates to look at: one-tap chips, a month picker (for filing) and exact dates. `ranges` replaces the default chips. */
export function RangePicker({ from, to, set, ranges, month }: { from: string; to: string; set: (f: string, t: string) => void; ranges?: [string, string, string][]; month?: boolean }) {
  const chips = ranges ?? presets(), ym = from.slice(0, 7), isMonth = from.endsWith("-01") && to === monthEnd(ym);
  return <div className="p2c-range">
    <div className="adx-chips" role="group" aria-label="Quick date ranges">{chips.map(([l, f, t]) => <button key={l} type="button" className="adx-chip" aria-pressed={from === f && to === t} onClick={() => set(f, t)}>{l}</button>)}</div>
    <div className="p2c-dates">
      {month && <label className="p2c-date"><span>Pick a month</span><input className="p2c-input" type="month" value={isMonth ? ym : ""} max={ymd(new Date()).slice(0, 7)} onChange={(e) => e.target.value && set(e.target.value + "-01", monthEnd(e.target.value))} /></label>}
      <label className="p2c-date"><span>From</span><input className="p2c-input" type="date" value={from} max={to} onChange={(e) => e.target.value && set(e.target.value, to)} /></label>
      <label className="p2c-date"><span>To</span><input className="p2c-input" type="date" value={to} min={from} onChange={(e) => e.target.value && set(from, e.target.value)} /></label>
    </div>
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
  const t = r?.totals, tax = (x: Tax) => x.cgst + x.sgst + x.igst, none = !!r && r.invoices.length === 0;
  const label = from === to ? day(from) : `${day(from)} to ${day(to)}`;
  return <div className="p2c-stack">
    <RangePicker month from={from} to={to} set={(f, t2) => { setFrom(f); setTo(t2); }} />
    {err && <EmptyState icon={FileText} title="Could not load the GST report" hint="Check the dates, then try again." action={<Button onClick={load}>Try again</Button>} />}
    {r?.missing.length ? <InlineStatus tone="warn" detail={r.missing.join("; ")}>Some details are missing until the latest database updates are run</InlineStatus> : null}
    {r?.truncated && <InlineStatus tone="warn">Only the first 5,000 orders were read. Pick a shorter range.</InlineStatus>}
    {!r && !err && <><SkeletonStats n={4} /><SkeletonRows rows={4} cols={4} /></>}
    {r && t && <>
      <div className="adx-stats">
        <StatCard label="GST collected" value={rs(tax(t))} hint={`In ${label}`} />
        <StatCard label="Sales including GST" value={rs(t.netPaise)} hint={t.refundPaise ? `After ${rs(t.refundPaise)} refunded` : "No refunds"} />
        <StatCard label="Sales before GST" value={rs(t.taxable)} hint="What GST is charged on" />
        <StatCard label="Invoices" value={r.orders} hint={r.invoiceRange.first ? `${r.invoiceRange.first} to ${r.invoiceRange.last}` : "None numbered yet"} />
      </div>
      <section className="adx-block" aria-labelledby="gst-dl">
        <h2 id="gst-dl">Download for your accountant</h2>
        <p className="p2c-lede">Both open in Excel or Google Sheets. Send your accountant both files for {label}.</p>
        <div className="p2c-dl">
          <button type="button" className="p2c-dlbtn" onClick={register} disabled={none}><Download size={20} aria-hidden="true" /><span><b>Invoice list</b><small>One line per invoice with its tax split. Used to file your GST return.</small></span></button>
          <button type="button" className="p2c-dlbtn" onClick={summary} disabled={none}><Download size={20} aria-hidden="true" /><span><b>Tax summary</b><small>Totals by product code (HSN) and tax rate, plus delivery charges.</small></span></button>
        </div>
        {none ? <p className="adx-note">Nothing to download for these dates.</p> : <p className="adx-note">Counted: online orders once paid, and cash on delivery orders once you have confirmed them or sent them out. Cancelled, fully refunded and unpaid orders are left out.</p>}
      </section>
      {none ? <section className="adx-block"><EmptyState icon={FileText} title="No invoices in these dates" hint="An online order is counted once it is paid. A cash on delivery order is counted once you confirm it or send it out. Try another month." action={<Button variant="outline" onClick={() => { const p = presets()[1]; setFrom(p[1]); setTo(p[2]); }}>Show last month</Button>} /></section> : <>
        <section className="adx-block" aria-labelledby="gst-split">
          <h2 id="gst-split">Where the tax comes from</h2>
          <p className="p2c-lede">{r.invoiceRange.first ? `Invoice numbers ${r.invoiceRange.first} to ${r.invoiceRange.last}.` : "Invoice numbers have not been issued for these orders yet."} {r.sellerState}{r.gstin ? `, GSTIN ${r.gstin}` : ""}.{r.invoiceRange.withoutNumber > 0 && r.invoiceRange.first ? ` ${r.invoiceRange.withoutNumber} have no number yet; it is created the first time the invoice is opened.` : ""}</p>
          <DataTable<[string, number, string, boolean?]> mobileCards rows={[["Sales before GST", t.taxable, "The part of the price that is not tax."], ["CGST", t.cgst, `Half of the tax on orders delivered inside ${r.sellerState}.`], ["SGST", t.sgst, `The other half, for orders inside ${r.sellerState}.`], ["IGST", t.igst, `All of the tax on orders delivered to another state.`], ["Total GST", tax(t), "CGST + SGST + IGST. This is what you owe, before any credit.", true]]} rowKey={(x) => x[0]}
            columns={[{ key: "n", header: "Item", primary: true, render: (x) => x[3] ? <b>{x[0]}</b> : x[0] }, { key: "h", header: "What it means", render: (x) => <span className="p2c-mute">{x[2]}</span> }, { key: "v", header: "Amount", num: true, render: (x) => x[3] ? <b>{rs(x[1])}</b> : rs(x[1]) }]} />
          {r.refundedOrders > 0 && <p className="adx-note">{r.refundedOrders} refunded order{r.refundedOrders > 1 ? "s" : ""} are taken off as credit notes ({rs(t.refundPaise)}).</p>}
          <details className="p2c-details"><summary>What do these words mean?</summary><dl className="p2c-gloss">
            <div><dt>GST</dt><dd>The tax already included in your prices. It is worked back from what the customer paid, as on the invoice, at {r.rate}%.</dd></div>
            <div><dt>CGST and SGST</dt><dd>The two halves of GST on a sale inside {r.sellerState}: central and state.</dd></div>
            <div><dt>IGST</dt><dd>GST on a sale to another state, kept as one amount.</dd></div>
            <div><dt>HSN code</dt><dd>A standard number that names the kind of product. Your accountant needs it on the return.</dd></div>
            <div><dt>Credit note</dt><dd>The paper record of a refund, which reduces the tax you owe.</dd></div>
          </dl><p className="p2c-mute">Your accountant should confirm the HSN codes and the {r.rate}% rate.</p></details>
        </section>
        <section className="adx-block" aria-labelledby="gst-hsn">
          <h2 id="gst-hsn">By product code (HSN)</h2>
          <DataTable<Hsn> mobileCards rows={r.byHsn} rowKey={(h) => h.hsn + h.what} columns={[
            { key: "c", header: "Code", render: (h) => h.hsn }, { key: "w", header: "What", primary: true, render: (h) => h.what }, { key: "q", header: "Qty", num: true, render: (h) => h.qty || "" }, { key: "r", header: "Rate", num: true, render: (h) => `${h.rate}%` },
            { key: "t", header: "Before GST", num: true, render: (h) => rs(h.taxable) }, { key: "cg", header: "CGST", num: true, render: (h) => rs(h.cgst) }, { key: "sg", header: "SGST", num: true, render: (h) => rs(h.sgst) }, { key: "ig", header: "IGST", num: true, render: (h) => rs(h.igst) }]} />
          <h3 className="p2c-h p2c-gap">By tax rate</h3>
          <DataTable<Report["byRate"][number]> mobileCards rows={r.byRate} rowKey={(x) => String(x.rate)} columns={[
            { key: "r", header: "Rate", primary: true, num: true, render: (x) => `${x.rate}%` }, { key: "t", header: "Before GST", num: true, render: (x) => rs(x.taxable) }, { key: "cg", header: "CGST", num: true, render: (x) => rs(x.cgst) }, { key: "sg", header: "SGST", num: true, render: (x) => rs(x.sgst) }, { key: "ig", header: "IGST", num: true, render: (x) => rs(x.igst) }]} />
          <p className="adx-note">Delivery charges and the cash on delivery fee count as a service (SAC 996812) at the same rate: {rs(r.shipping.taxable)} before GST, {rs(tax(r.shipping))} GST, already included above.</p>
        </section>
        <section className="adx-block" aria-labelledby="gst-inv">
          <h2 id="gst-inv">Invoices</h2>
          <DataTable<Inv> mobileCards rows={r.invoices.slice(0, 200)} rowKey={(i) => i.orderId} columns={[
            { key: "i", header: "Invoice", primary: true, render: (i) => <>{i.invoiceNo ? <b>{i.invoiceNo}</b> : <span className="p2c-mute">{i.orderId}</span>}{i.refundPaise > 0 && <> <StatusPill tone="info">Refunded {rs(i.refundPaise)}</StatusPill></>}</> },
            { key: "d", header: "Date", render: (i) => day(i.date) }, { key: "s", header: "State", render: (i) => i.state || "Not given" },
            { key: "t", header: "Before GST", num: true, render: (i) => rs(i.taxable) }, { key: "cg", header: "CGST", num: true, render: (i) => rs(i.cgst) }, { key: "sg", header: "SGST", num: true, render: (i) => rs(i.sgst) }, { key: "ig", header: "IGST", num: true, render: (i) => rs(i.igst) }, { key: "n", header: "Total", num: true, render: (i) => rs(i.netPaise) }]} />
          {r.invoices.length > 200 && <p className="adx-note">Showing the first 200. The downloaded list has all {r.invoices.length}.</p>}
        </section>
      </>}
    </>}
  </div>;
}
