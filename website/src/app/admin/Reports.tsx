"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { BarChart3, Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { csvCell } from "./csv";
import { inrPaise } from "../../lib/money";
import { RangePicker, presets, recentRanges } from "./Gst";
import type { Api } from "./AdminViews";
import ProfitByProduct from "./ProfitByProduct";
import { DataTable, EmptyState, InlineStatus, SkeletonBar, SkeletonRows, SkeletonStats, StatCard, StatusPill } from "./ui";

type Report = { rate: number; truncated: boolean; summary: Record<string, number>; products: { name: string; units: number; paise: number }[]; repeat: { email: string; orders: number; paise: number; last: string }[]; rows: Record<string, string | number>[] };
type PRow = { name: string; units: number; unitsNoCost: number; revenuePaise: number; revenueCostedPaise: number; costPaise: number; marginPaise: number; marginPct: number | null };
type OCost = { orders: number; online: number; cod: number; gatewayFeePaise: number; courierPaise: number; courierActualOrders: number; shippingChargedPaise: number; netShippingPaise: number; rtoCount: number; rtoLossPaise: number; perOrderPaise: number; refundedOnlinePaise: number; feePct: number; courierRupees: number };
type Profit = { rows: PRow[]; total: PRow; coveragePct: number; costsReady: boolean };

const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const parse = (s: string) => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
const dm = (s: string) => parse(s).toLocaleDateString("en-IN", { day: "numeric", month: "short" });
const dmy = (s: string) => parse(s).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
const rs = (n: unknown) => inrPaise(Number(n));
/** A short money label for the chart axis: 12.5k, 2.4L. */
const axis = (paise: number) => { const r = paise / 100; return r >= 1e5 ? `₹${+(r / 1e5).toFixed(1)}L` : r >= 1e3 ? `₹${+(r / 1e3).toFixed(1)}k` : `₹${Math.round(r)}`; };

/** Sales per day (or per week for long ranges), as labelled columns. The numbers are on the axis and in each column's tooltip, so nothing depends on colour. */
function bucketize(rows: Report["rows"], from: string, to: string) {
  const a = parse(from), b = parse(to), days = Math.max(1, Math.round((b.getTime() - a.getTime()) / 864e5) + 1), step = days <= 45 ? 1 : days <= 200 ? 7 : 30;
  const out: { start: string; end: string; v: number }[] = [];
  for (let i = 0; i < days && out.length < 400; i += step) { const s = new Date(a); s.setDate(s.getDate() + i); const e = new Date(a); e.setDate(e.getDate() + Math.min(i + step, days) - 1); out.push({ start: ymd(s), end: ymd(e), v: 0 }); }
  for (const r of rows) { const d = String(r.date), k = out.findLast((x) => x.start <= d); if (k && d <= k.end) k.v += Number(r.totalPaise); }
  return { buckets: out, step };
}

function SalesChart({ rows, from, to }: { rows: Report["rows"]; from: string; to: string }) {
  const { buckets, step } = useMemo(() => bucketize(rows, from, to), [rows, from, to]);
  const max = Math.max(1, ...buckets.map((b) => b.v)), best = buckets.reduce((m, b) => (b.v > m.v ? b : m), buckets[0]), unit = step === 1 ? "day" : step === 7 ? "week" : "month";
  const nameOf = (b: { start: string; end: string }) => (step === 1 ? dm(b.start) : `${dm(b.start)} to ${dm(b.end)}`);
  const total = buckets.reduce((n, b) => n + b.v, 0), idx = [0, Math.floor((buckets.length - 1) / 2), buckets.length - 1].filter((v, i, a2) => a2.indexOf(v) === i);
  return <figure className="p2c-chartwrap">
    <div className="p2c-chart" role="img" aria-label={`Sales by ${unit}, ${dmy(from)} to ${dmy(to)}. Total ${rs(total)}.${best.v ? ` Best ${unit}: ${nameOf(best)}, ${rs(best.v)}.` : ""}`}>
      <div className="p2c-yax" aria-hidden="true"><span>{axis(max)}</span><span>{axis(max / 2)}</span><span>₹0</span></div>
      <div className="p2c-plot" aria-hidden="true">
        <div className="p2c-cols">{buckets.map((b) => <div key={b.start} title={`${nameOf(b)}: ${rs(b.v)}`} className={b === best && b.v > 0 ? "best" : undefined}><i style={{ height: `${b.v ? Math.max(3, (b.v / max) * 100) : 0}%` }} /></div>)}</div>
        <div className="p2c-xax">{idx.map((i) => <span key={i} style={{ left: `${((i + 0.5) / buckets.length) * 100}%` }}>{dm(buckets[i].start)}</span>)}</div>
      </div>
    </div>
    <figcaption className="p2c-cap">{best.v > 0 ? <>Best {unit}: <b>{nameOf(best)}</b>, {rs(best.v)} (darker column). Each column is one {unit}{step > 1 ? " of sales" : ""}.</> : "No sales in this period."}</figcaption>
  </figure>;
}

export default function Reports({ api, openProducts }: { api: Api; openProducts?: () => void }) {
  const init = presets()[0];
  const [from, setFrom] = useState(init[1]), [to, setTo] = useState(init[2]);
  const [r, setR] = useState<Report | null>(null), [err, setErr] = useState(false);
  const load = useCallback(() => { setErr(false); setR(null); api(`/api/admin/reports?from=${from}&to=${to}`).then((x) => (x.ok ? setR(x.data) : setErr(true))); }, [api, from, to]);
  useEffect(load, [load]);
  const [pf, setPf] = useState<Profit | null | undefined>(undefined);
  useEffect(() => { setPf(undefined); api(`/api/admin/profit?from=${from}&to=${to}`).then((x) => setPf(x.ok ? x.data : null)); }, [api, from, to]);
  const [oc, setOc] = useState<OCost | null | undefined>(undefined);
  useEffect(() => { setOc(undefined); api(`/api/admin/order-cost?from=${from}&to=${to}`).then((x) => setOc(x.ok ? x.data : null)); }, [api, from, to]);
  const ranges = useMemo(() => [...presets().slice(0, 2), ...recentRanges(), ...presets().slice(2, 3)] as [string, string, string][], []);
  function csv() {
    if (!r) return;
    const head = ["Order", "Date", "Customer email", "State", "Payment", "Status", "Coupon", "Taxable value", "CGST", "SGST", "IGST", "Delivery (incl. GST)", "Discount", "Invoice total"];
    const f = (n: unknown) => (Number(n) / 100).toFixed(2);
    const lines = [head, ...r.rows.map((x) => [x.id, x.date, x.email, x.state, x.method === "cod" ? "Cash on delivery" : "Online", x.status, x.coupon, f(x.taxablePaise), f(x.cgstPaise), f(x.sgstPaise), f(x.igstPaise), f(x.shippingPaise), f(x.discountPaise), f(x.totalPaise)].map(String))];
    const blob = new Blob([lines.map((l) => l.map(csvCell).join(",")).join("\n")], { type: "text/csv" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = `22north-sales-${from}-to-${to}.csv`; a.click();
  }
  const s = r?.summary, empty = !!r && s!.orders === 0, few = !!r && s!.orders > 0 && s!.orders < 5;
  const topMax = Math.max(1, ...(r?.products ?? []).map((p) => p.paise));
  return <div className="p2c-stack">
    <RangePicker ranges={ranges} from={from} to={to} set={(f, t) => { setFrom(f); setTo(t); }} />
    {err && <EmptyState icon={BarChart3} title="Could not load this report" hint="Check the dates, then try again." action={<Button onClick={load}>Try again</Button>} />}
    {r?.truncated && <InlineStatus tone="warn">Only the latest 2,000 orders are read. Narrow the dates if older ones are missing.</InlineStatus>}
    {!r && !err && <><SkeletonStats n={4} /><div className="adx-block"><SkeletonBar w="30%" h={16} /><div className="adx-skgap" /><SkeletonBar h={180} /></div><SkeletonRows rows={4} cols={3} /></>}
    {r && s && <>
      <div className="adx-stats">
        <StatCard label="Sales" value={rs(s.totalPaise)} hint="Cancelled and unpaid orders left out" />
        <StatCard label="Orders" value={s.orders} hint={s.orders ? `${s.customers} customer${s.customers === 1 ? "" : "s"}` : "None in these dates"} />
        <StatCard label="Average order" value={s.orders ? rs(Math.round(s.totalPaise / s.orders)) : "None yet"} hint="Sales divided by orders" />
        <StatCard label="Came back to buy again" value={s.customers ? `${s.repeatCustomers} of ${s.customers}` : "None yet"} hint="Ordered more than once" />
      </div>
      {empty ? <section className="adx-block"><EmptyState icon={BarChart3} title="No sales in these dates" hint="Reports fill in as orders come in. Try a longer period to see more." action={<Button variant="outline" onClick={() => { const x = recentRanges()[1]; setFrom(x[1]); setTo(x[2]); }}>Show the last 30 days</Button>} /></section> : <>
        {few && <p className="p2c-lede">Only {s.orders} order{s.orders === 1 ? "" : "s"} so far, so the charts are sparse. They fill out as more come in.</p>}
        <section className="adx-block" aria-labelledby="rp-sales">
          <div className="adx-block-head"><h2 id="rp-sales">Sales over time</h2><Button variant="outline" onClick={csv} disabled={!r.rows.length}><Download size={15} aria-hidden="true" />Download for accountant</Button></div>
          <SalesChart rows={r.rows} from={from} to={to} />
          <p className="adx-note">The download has one line per order with its GST split. Prices include GST, which is worked back from each order total, as on the invoice. Partial refunds are taken off.</p>
        </section>
        <div className="p2c-two">
          <section className="adx-block" aria-labelledby="rp-top">
            <h2 id="rp-top">Best sellers</h2>
            {r.products.length ? <ol className="p2c-rank">{r.products.slice(0, 8).map((p) => <li key={p.name}><div className="p2c-rank-top"><span>{p.name}</span><b>{rs(p.paise)}</b></div><div className="adx-bar" aria-hidden="true"><i style={{ width: `${(p.paise / topMax) * 100}%` }} /></div><small className="p2c-sub">{p.units} sold</small></li>)}</ol> : <p className="p2c-mute">No sales in these dates.</p>}
            {r.products.length > 8 && <p className="adx-note">Top 8 of {r.products.length} products by sales.</p>}
          </section>
          <section className="adx-block" aria-labelledby="rp-rep">
            <h2 id="rp-rep">Customers who ordered again</h2>
            <p className="p2c-lede">{s.repeatCustomers} of {s.customers} customers ordered more than once in these dates.</p>
            <DataTable<Report["repeat"][number]> mobileCards rows={r.repeat} rowKey={(c) => c.email}
              empty={<EmptyState compact icon={BarChart3} title="No repeat buyers in these dates yet" hint="Someone who orders twice will be listed here. A thank-you note after the first order helps." />}
              columns={[{ key: "e", header: "Customer", primary: true, render: (c) => <span className="p2c-wrap">{c.email}</span> }, { key: "o", header: "Orders", num: true, render: (c) => c.orders }, { key: "p", header: "Spent", num: true, render: (c) => rs(c.paise) }, { key: "l", header: "Last order", render: (c) => dm(c.last) }]} />
          </section>
        </div>
      </>}
      <section className="adx-block" aria-labelledby="rp-profit">
        <h2 id="rp-profit">Profit</h2>
        <p className="p2c-lede">Profit is what customers paid for the goods (without GST, after discounts and refunds) minus what the goods cost you. We only count products that have a cost price.</p>
        {pf === undefined ? <SkeletonRows rows={3} cols={4} /> : pf === null ? <InlineStatus tone="warn" detail="Try again in a moment, or pick other dates.">Profit could not be worked out</InlineStatus> : <>
          {!pf.costsReady && <InlineStatus tone="warn" detail="Cost prices need a one-time database update (migration 0019) before they can be saved.">Cost prices cannot be saved yet</InlineStatus>}
          {pf.rows.length === 0 ? <EmptyState compact icon={BarChart3} title="No sales to work profit out from" hint="Once orders come in, profit per product shows here." /> : <>
            <div className="p2c-cover">
              <div className="p2c-cover-t"><b>{pf.coveragePct}% of sales have a cost price</b>{pf.total.unitsNoCost > 0 ? <StatusPill tone="warn">{pf.total.unitsNoCost} of {pf.total.units} items missing</StatusPill> : <StatusPill tone="ok">All items covered</StatusPill>}</div>
              <div className="adx-bar" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pf.coveragePct} aria-label="Share of sales with a cost price"><i style={{ width: `${pf.coveragePct}%` }} /></div>
              {pf.total.unitsNoCost > 0 && <p className="p2c-mute">To fix: open Products, open a product, and fill in the cost price of each option. Until then, the margin below leaves {100 - pf.coveragePct}% of sales out.</p>}
            </div>
            <div className="adx-stats"><StatCard label="Revenue" value={rs(pf.total.revenuePaise)} hint="Without GST" /><StatCard label="Cost of goods" value={pf.total.revenueCostedPaise ? rs(pf.total.costPaise) : "Not entered"} hint="Items with a cost price" /><StatCard label="Profit" value={pf.total.marginPct === null ? "Not known" : rs(pf.total.marginPaise)} hint={pf.total.marginPct === null ? "Add cost prices first" : `${pf.total.marginPct}% of the costed sales`} /></div>
            <DataTable<PRow> mobileCards rows={pf.rows} rowKey={(p) => p.name} columns={[
              { key: "n", header: "Product", primary: true, render: (p) => p.name }, { key: "u", header: "Sold", num: true, render: (p) => p.units }, { key: "r", header: "Revenue", num: true, render: (p) => rs(p.revenuePaise) },
              { key: "c", header: "Cost", num: true, render: (p) => (p.revenueCostedPaise ? rs(p.costPaise) : "Not entered") },
              { key: "m", header: "Profit", num: true, render: (p) => p.marginPct === null ? <StatusPill tone="warn">No cost price</StatusPill> : <>{rs(p.marginPaise)} ({p.marginPct}%){p.unitsNoCost > 0 && <small className="p2c-sub">{p.unitsNoCost} sold without a cost price</small>}</> }]} />
          </>}
        </>}
      </section>
      <ProfitByProduct api={api} from={from} to={to} openProducts={openProducts} />
      <section className="adx-block" aria-labelledby="rp-cost">
        <h2 id="rp-cost">What each order really cost you</h2>
        <p className="p2c-lede">Besides the goods, every order costs you the payment fee and the courier. These are estimates until the real charges are stored, so use them to spot trends, not to the rupee.</p>
        {oc === undefined ? <SkeletonRows rows={3} cols={3} /> : oc === null ? <InlineStatus tone="warn" detail="Try again in a moment, or pick other dates.">Costs could not be worked out</InlineStatus> : oc.orders === 0 && oc.rtoCount === 0 ? <EmptyState compact icon={BarChart3} title="No orders to work costs out from" hint="Once orders are paid or confirmed, their fees show here." /> : <>
          <div className="adx-stats">
            <StatCard label="Cost per order (estimate)" value={rs(oc.perOrderPaise)} hint="Payment fee plus delivery you paid for, minus delivery customers paid" />
            <StatCard label="Payment fees (estimate)" value={rs(oc.gatewayFeePaise)} hint={`${oc.feePct}% on ${oc.online} online order${oc.online === 1 ? "" : "s"}. Not returned on refunds`} />
            <StatCard label="Delivery, net (estimate)" value={rs(oc.netShippingPaise)} hint={`Courier ${rs(oc.courierPaise)} less ${rs(oc.shippingChargedPaise)} paid by customers`} />
            <StatCard label="Parcels sent back (estimate)" value={oc.rtoCount ? rs(oc.rtoLossPaise) : "None"} hint={oc.rtoCount ? `${oc.rtoCount} parcel${oc.rtoCount === 1 ? "" : "s"}, out and back` : "Good. Cash orders are the usual cause"} />
          </div>
          <p className="adx-note">Courier charges use {oc.courierActualOrders > 0 ? `${oc.courierActualOrders} real charge${oc.courierActualOrders === 1 ? "" : "s"} and` : ""} your estimate of {rs(oc.courierRupees * 100)} per parcel for the rest. Change the payment fee and courier estimate under Shipping, Cost estimates. {oc.refundedOnlinePaise > 0 && <>Refunded online orders ({rs(oc.refundedOnlinePaise)}) still paid their fee.</>}</p>
        </>}
      </section>
    </>}
  </div>;
}
