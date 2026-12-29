"use client";
import { useEffect, useState } from "react";
import { InlineStatus, SkeletonBar } from "./ui";
import type { Api } from "./AdminViews";
import { roi, type Row, type Totals } from "../../server/email-metrics-core";

type Report = { ready: false } | { ready: true; days: number; costPerEmailPaise: number; attributionDays: number; rows: Row[]; total: Totals; salesTotal: Totals };
const inr = (paise: number) => "₹" + Math.round(paise / 100).toLocaleString("en-IN");
const pct = (a: number, b: number) => (b > 0 ? (Math.round((a / b) * 1000) / 10).toLocaleString("en-IN") + "%" : "-");
const times = (r: number | null) => (r == null ? "-" : r >= 100 ? Math.round(r).toLocaleString("en-IN") + "x" : r.toFixed(1) + "x");

// Results for every email the shop sends: how many went out, how many people came back, the orders that followed and what they were worth.
export default function EmailResults({ api }: { api: Api }) {
  const [days, setDays] = useState(30), [r, setR] = useState<Report | null>(null), [failed, setFailed] = useState(false);
  useEffect(() => { setR(null); api(`/api/admin/email-metrics?days=${days}`, { cache: "no-store" }).then((x) => { if (x.ok) { setR(x.data); setFailed(false); } else setFailed(true); }); }, [api, days]);
  return <section className="adx-block au-card er" aria-labelledby="er-h">
    <div className="au-head">
      <div><h2 id="er-h">Email results</h2><p>What each email did. A visit is someone who tapped a link in it. An order is credited to the last email the customer came from in the 7 days before ordering.</p></div>
      <select className="ad-in er-days" aria-label="Period" value={days} onChange={(e) => setDays(Number(e.target.value))}><option value={7}>Last 7 days</option><option value={30}>Last 30 days</option><option value={90}>Last 90 days</option></select>
    </div>
    {failed && <InlineStatus tone="warn" detail="Check your connection, then reopen this screen.">Could not load the results</InlineStatus>}
    {!r && !failed && <SkeletonBar h={140} />}
    {r && !r.ready && <InlineStatus tone="warn" detail="In Supabase, open the SQL editor and run 0036_email_metrics. Counting starts after that.">One database update is missing</InlineStatus>}
    {r && r.ready && (r.rows.length === 0 ? <p className="au-mute">Nothing yet. Counting began when this was added, so the first numbers appear after the next emails go out.</p> : <>
      <dl className="er-tiles">
        <div><dt>Emails sent</dt><dd>{r.total.sent.toLocaleString("en-IN")}</dd></div>
        <div><dt>Came back</dt><dd>{r.total.visits.toLocaleString("en-IN")}</dd><small>{pct(r.total.visits, r.total.sent)} of sent</small></div>
        <div><dt>Orders credited</dt><dd>{r.total.orders.toLocaleString("en-IN")}</dd></div>
        <div><dt>Sales from email</dt><dd>{inr(r.total.revenuePaise)}</dd><small>Sales emails: {inr(r.salesTotal.revenuePaise)}, {times(roi(r.salesTotal.revenuePaise, r.salesTotal.costPaise))} the cost</small></div>
      </dl>
      <div className="er-scroll"><table className="adx-table"><thead><tr><th>Email</th><th>Sent</th><th>Came back</th><th>Orders</th><th>Sales</th><th>Per 100 sent</th><th title="Sales for every rupee spent sending">Return</th></tr></thead><tbody>
        {r.rows.map((x) => <tr key={x.campaign}>
          <th scope="row">{x.label}{!x.sales && <small> order update</small>}</th>
          <td>{x.sent.toLocaleString("en-IN")}</td><td>{x.visits.toLocaleString("en-IN")} <small>{pct(x.visits, x.sent)}</small></td>
          <td>{x.orders}</td><td>{inr(x.revenuePaise)}</td>
          <td>{x.sent ? inr((x.revenuePaise / x.sent) * 100) : "-"}</td>
          <td>{x.sales ? times(roi(x.revenuePaise, x.costPaise)) : "-"}</td>
        </tr>)}
      </tbody></table></div>
      <p className="au-need">Return is sales divided by what the sending cost (₹{(r.costPerEmailPaise / 100).toFixed(2)} an email; set EMAIL_COST_PAISE to your plan's real price). Opens are not shown: phones now pre-load images, so an open count would be wrong. Discounts and the cost of the goods are not taken off, so treat Return as a sign of what works, not as profit.</p>
    </>)}
  </section>;
}
