"use client";
import { useCallback, useEffect, useState } from "react";
import { csvCell } from "./csv";
import { inrPaise } from "../../lib/money";
import { Hint } from "./Icons";
import type { Api } from "./AdminViews";

type Report = { rate: number; truncated: boolean; summary: Record<string, number>; products: { name: string; units: number; paise: number }[]; repeat: { email: string; orders: number; paise: number; last: string }[]; rows: Record<string, string | number>[] };
const iso = (d: Date) => d.toISOString().slice(0, 10);
const today = new Date();
const monthStart = new Date(today.getFullYear(), today.getMonth(), 1);

type PRow = { name: string; units: number; unitsNoCost: number; revenuePaise: number; revenueCostedPaise: number; costPaise: number; marginPaise: number; marginPct: number | null };
type Profit = { rows: PRow[]; total: PRow; coveragePct: number; costsReady: boolean };

export default function Reports({ api }: { api: Api }) {
  const [from, setFrom] = useState(iso(new Date(monthStart.getTime() - monthStart.getTimezoneOffset() * 60000))), [to, setTo] = useState(iso(new Date(today.getTime() - today.getTimezoneOffset() * 60000)));
  const [r, setR] = useState<Report | null>(null), [err, setErr] = useState(false);
  const load = useCallback(() => { setErr(false); api(`/api/admin/reports?from=${from}&to=${to}`).then((x) => (x.ok ? setR(x.data) : setErr(true))); }, [api, from, to]);
  useEffect(load, [load]);
  const [pf, setPf] = useState<Profit | null>(null);
  useEffect(() => { setPf(null); api(`/api/admin/profit?from=${from}&to=${to}`).then((x) => setPf(x.ok ? x.data : null)); }, [api, from, to]);
  const rs = (n: unknown) => inrPaise(Number(n));
  function csv() {
    if (!r) return;
    const head = ["Order", "Date", "Customer email", "State", "Payment", "Status", "Coupon", "Taxable value", "CGST", "SGST", "IGST", "Delivery (incl. GST)", "Discount", "Invoice total"];
    const f = (n: unknown) => (Number(n) / 100).toFixed(2);
    const lines = [head, ...r.rows.map((x) => [x.id, x.date, x.email, x.state, x.method === "cod" ? "Cash on delivery" : "Online", x.status, x.coupon, f(x.taxablePaise), f(x.cgstPaise), f(x.sgstPaise), f(x.igstPaise), f(x.shippingPaise), f(x.discountPaise), f(x.totalPaise)].map(String))];
    const blob = new Blob([lines.map((l) => l.map(csvCell).join(",")).join("\n")], { type: "text/csv" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = `22north-sales-${from}-to-${to}.csv`; a.click();
  }
  const s = r?.summary;
  return <div>
    <div className="ad-tools"><label className="ad-lab" htmlFor="rp-from">From</label><input id="rp-from" className="ad-in" type="date" value={from} onChange={(e) => setFrom(e.target.value)} /><label className="ad-lab" htmlFor="rp-to">To</label><input id="rp-to" className="ad-in" type="date" value={to} onChange={(e) => setTo(e.target.value)} /><button className="ad-btn" onClick={csv} disabled={!r?.rows.length}>Download accountant CSV</button></div>
    {err && <p>Could not load the report.</p>}
    {r && s && <>
      {r.truncated && <p style={{ color: "var(--ad-mute)", fontSize: 13 }}>Only the latest 2,000 orders are read. Narrow the dates if older ones are missing.</p>}
      <div className="ad-panel"><h3>Sales</h3>
        <p>{s.orders} orders from {s.customers} customers. Total {rs(s.totalPaise)}. Cancelled, refunded and unpaid online orders are left out, and partial refunds are taken off.</p>
        <table><thead><tr><th>GST at {r.rate}%</th><th className="num">Amount</th></tr></thead><tbody>
          <tr><td>Taxable value</td><td className="num">{rs(s.taxablePaise)}</td></tr><tr><td>CGST</td><td className="num">{rs(s.cgstPaise)}</td></tr><tr><td>SGST</td><td className="num">{rs(s.sgstPaise)}</td></tr><tr><td>IGST</td><td className="num">{rs(s.igstPaise)}</td></tr></tbody></table>
        <Hint label="How GST is worked out">Prices include GST, so tax is worked back from each order total, as on the invoice. Orders in your own state split into CGST and SGST. Others are IGST. Your accountant should confirm the rate and the split.</Hint></div>
      <div className="ad-panel" style={{ marginTop: 12 }}><h3>Sales by product</h3>
        {r.products.length ? <table><thead><tr><th>Product</th><th className="num">Units</th><th className="num">Sales</th></tr></thead><tbody>{r.products.map((p) => <tr key={p.name}><td>{p.name}</td><td className="num">{p.units}</td><td className="num">{rs(p.paise)}</td></tr>)}</tbody></table> : <p>No sales in these dates.</p>}</div>
      <div className="ad-panel" style={{ marginTop: 12 }}><h3>Profit</h3>
        {!pf ? <p className="ad-mute">Profit could not be worked out for these dates.</p> : <>
          <p>Revenue is what customers paid for the goods, after discounts and refunds, without GST. Cost is the cost price you entered for each product option (Products, open a product). Margin only counts items that have a cost.</p>
          {!pf.costsReady && <p className="ad-pill warn">Cost prices need a one-time database update (migration 0019) before they can be saved.</p>}
          {pf.total.unitsNoCost > 0 && <p className="ad-pill warn">{pf.total.unitsNoCost} of {pf.total.units} items sold have no cost entered, so {100 - pf.coveragePct}% of revenue is not in the margin.</p>}
          <div className="ad-tablewrap"><table><thead><tr><th>Product</th><th className="num">Units</th><th className="num">Revenue</th><th className="num">Cost of goods</th><th className="num">Gross margin</th></tr></thead><tbody>
            {pf.rows.map((p) => <tr key={p.name}><td>{p.name}</td><td className="num">{p.units}</td><td className="num">{rs(p.revenuePaise)}</td><td className="num">{p.revenueCostedPaise ? rs(p.costPaise) : "-"}</td><td className="num">{p.marginPct === null ? <span className="ad-pill warn">No cost entered</span> : <>{rs(p.marginPaise)} ({p.marginPct}%){p.unitsNoCost > 0 && <> <span className="ad-pill warn">{p.unitsNoCost} without cost</span></>}</>}</td></tr>)}
            {pf.rows.length > 0 && <tr><td><b>All products</b></td><td className="num"><b>{pf.total.units}</b></td><td className="num"><b>{rs(pf.total.revenuePaise)}</b></td><td className="num"><b>{pf.total.revenueCostedPaise ? rs(pf.total.costPaise) : "-"}</b></td><td className="num"><b>{pf.total.marginPct === null ? "No cost entered" : `${rs(pf.total.marginPaise)} (${pf.total.marginPct}%)`}</b></td></tr>}
            {pf.rows.length === 0 && <tr><td colSpan={5} className="ad-empty">No sales in these dates.</td></tr>}
          </tbody></table></div></>}</div>
      <div className="ad-panel" style={{ marginTop: 12 }}><h3>Repeat customers</h3>
        <p>{s.repeatCustomers} of {s.customers} customers ordered more than once in these dates.</p>
        {r.repeat.length > 0 && <table><thead><tr><th>Email</th><th className="num">Orders</th><th className="num">Spent</th><th>Last order</th></tr></thead><tbody>{r.repeat.map((c) => <tr key={c.email}><td>{c.email}</td><td className="num">{c.orders}</td><td className="num">{rs(c.paise)}</td><td>{c.last}</td></tr>)}</tbody></table>}</div>
    </>}
  </div>;
}
