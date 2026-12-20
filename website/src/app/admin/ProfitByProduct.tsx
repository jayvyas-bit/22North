"use client";
import { useEffect, useMemo, useState } from "react";
import { Boxes, PackageSearch } from "lucide-react";
import { Button } from "@/components/ui/button";
import { inrPaise } from "../../lib/money";
import type { Api } from "./AdminViews";
import { DataTable, EmptyState, InlineStatus, Segmented, SkeletonRows, StatusPill } from "./ui";

type Row = { name: string; units: number; unitsNoCost: number; revenuePaise: number; revenueCostedPaise: number; costPaise: number; feePaise: number; returnedUnits: number; returnLossPaise: number; profitPaise: number | null; marginPct: number | null };
type Data = { rows: Row[]; costMissing: string[]; bestProfit: string | null; lowEarners: string[]; totalProfitPaise: number; orders: number; feePct: number; costsReady: boolean };
const rs = (n: number) => inrPaise(n);
const SORTS = [{ key: "profit", label: "By profit" }, { key: "units", label: "By units sold" }, { key: "margin", label: "By margin" }];

/** "Which products make you money" for the Reports screen. Fees and returned parcels are estimates; products without a cost price are kept out of the margin ranking. */
export default function ProfitByProduct({ api, from, to, openProducts }: { api: Api; from: string; to: string; openProducts?: () => void }) {
  const [d, setD] = useState<Data | null | undefined>(undefined), [sort, setSort] = useState("profit");
  useEffect(() => { setD(undefined); api(`/api/admin/profit?by=product&from=${from}&to=${to}`).then((x) => setD(x.ok ? x.data : null)); }, [api, from, to]);
  const { ranked, missing } = useMemo(() => {
    const rows = d?.rows ?? [], costed = rows.filter((r) => r.profitPaise !== null), sold = rows.filter((r) => r.units > 0);
    const by = sort === "units" ? [...sold].sort((a, b) => b.units - a.units || b.revenuePaise - a.revenuePaise)
      : sort === "margin" ? [...costed].filter((r) => r.marginPct !== null).sort((a, b) => b.marginPct! - a.marginPct!)
      : costed;
    return { ranked: by, missing: sold.filter((r) => r.profitPaise === null) };
  }, [d, sort]);
  const top = Math.max(1, ...ranked.map((r) => Math.max(0, r.profitPaise ?? 0)));
  const fixCost = openProducts && <Button variant="outline" onClick={openProducts}>Add cost price in Products</Button>;
  return <section className="adx-block" aria-labelledby="rp-byprod">
    <h2 id="rp-byprod">Which products make you money</h2>
    <p className="p2c-lede">Per product, for the dates above: what you sold, minus what it cost you, minus a share of the payment fee and of parcels that came back. Fees and returns are estimates, so use this to compare products, not to the rupee.</p>
    {d === undefined ? <SkeletonRows rows={4} cols={4} /> : d === null ? <InlineStatus tone="warn" detail="Try again in a moment, or pick other dates.">Profit per product could not be worked out</InlineStatus> : d.rows.length === 0 ? <EmptyState compact icon={Boxes} title="No products sold in these dates" hint="Once orders come in, you will see which products earn the most here." /> : <>
      <ul className="pbp-insights">
        {d.bestProfit ? <li>Your best earner is <b>{d.bestProfit}</b>.</li> : <li>No product has a cost price yet, so we cannot say which earns most.</li>}
        {d.lowEarners.map((n) => <li key={n}><b>{n}</b> sells well but earns little: check its price or cost.</li>)}
        {d.orders > 0 && d.orders < 5 && <li className="pbp-soft">Based on only {d.orders} order{d.orders === 1 ? "" : "s"} so far. The ranking firms up as more come in.</li>}
      </ul>
      {!d.costsReady && <InlineStatus tone="warn" detail="Cost prices need a one-time database update (migration 0019) before they can be saved.">Cost prices cannot be saved yet</InlineStatus>}
      <Segmented label="Rank products" items={SORTS} value={sort} onChange={setSort} />
      {ranked.length === 0 ? <EmptyState compact icon={PackageSearch} title={sort === "margin" ? "No margin to rank yet" : "No profit to rank yet"} hint="Margin needs a cost price for the product. Add one and it will be ranked here." action={fixCost} /> :
        <DataTable<Row> mobileCards rows={ranked} rowKey={(r) => r.name} columns={[
          { key: "n", header: "Product", primary: true, render: (r) => <span className="pbp-name">{r.name}{r.profitPaise !== null && r.profitPaise > 0 && <span className="adx-bar pbp-bar" aria-hidden="true"><i style={{ width: `${(r.profitPaise / top) * 100}%` }} /></span>}{r.unitsNoCost > 0 && r.profitPaise !== null && <small className="p2c-sub">{r.unitsNoCost} of {r.units} sold without a cost price, left out of profit</small>}</span> },
          { key: "u", header: "Sold", num: true, render: (r) => r.units },
          { key: "r", header: "Revenue", num: true, render: (r) => rs(r.revenuePaise) },
          { key: "c", header: "Cost of goods", num: true, render: (r) => rs(r.costPaise) },
          { key: "f", header: "Payment fee (estimate)", num: true, render: (r) => (d.feePct > 0 ? rs(r.feePaise) : "None") },
          { key: "x", header: "Returned (estimate)", num: true, render: (r) => (r.returnedUnits ? <>{r.returnedUnits} unit{r.returnedUnits === 1 ? "" : "s"}, {rs(r.returnLossPaise)}</> : "None") },
          { key: "p", header: "Profit", num: true, render: (r) => (r.profitPaise === null ? "Not known" : <b>{r.profitPaise < 0 ? "Loss of " + rs(-r.profitPaise) : rs(r.profitPaise)}</b>) },
          { key: "m", header: "Margin", num: true, render: (r) => (r.marginPct === null ? "Not known" : `${r.marginPct}%`) }]} />}
      {missing.length > 0 && <div className="pbp-missing">
        <div className="pbp-missing-t"><StatusPill tone="warn">Cost price missing</StatusPill><span>{missing.length === 1 ? "1 product is" : `${missing.length} products are`} left out of the profit and margin ranking: {missing.map((m) => m.name).join(", ")}.</span></div>
        {fixCost}
      </div>}
    </>}
  </section>;
}
