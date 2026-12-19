import "server-only";
import { counts, type FinOrder } from "./gst";
import type { CostExtra, CostOpts } from "./order-cost";

// "Which products make you money": profit per product after the goods, a share of the payment fee and a share of returned-parcel losses.
// Fees and returns are ESTIMATES (same rates as the order-cost report). Integer paise throughout.
export type ProductProfit = {
  name: string;
  units: number; unitsNoCost: number; // units sold, and how many of them have no cost price
  revenuePaise: number; revenueCostedPaise: number; // without GST, after discounts and refunds; second figure counts costed items only
  costPaise: number; // cost of goods for costed items
  feePaise: number; // estimated payment fee share (costed items)
  returnedUnits: number; returnLossPaise: number; // units on parcels that came back, and their estimated share of the courier loss (costed items)
  profitPaise: number | null; marginPct: number | null; // null when no item of this product has a cost price
};
export type ProductProfitReport = { rows: ProductProfit[]; costMissing: string[]; bestProfit: string | null; lowEarners: string[]; totalProfitPaise: number; orders: number };

const isRto = (x?: CostExtra) => x?.issue === "rto_initiated" || x?.issue === "rto_delivered";
const pct = (n: number, d: number) => (d > 0 ? Math.round((n / d) * 1000) / 10 : null);
type Acc = Omit<ProductProfit, "profitPaise" | "marginPct">;

export function buildProfitByProduct(all: FinOrder[], costs: Map<string, number>, rate: number, extra: Map<string, CostExtra>, o: CostOpts): ProductProfitReport {
  const acc = new Map<string, Acc>(), feeRate = Math.max(0, o.feePct) / 100;
  const get = (name: string) => { let r = acc.get(name); if (!r) { r = { name, units: 0, unitsNoCost: 0, revenuePaise: 0, revenueCostedPaise: 0, costPaise: 0, feePaise: 0, returnedUnits: 0, returnLossPaise: 0 }; acc.set(name, r); } return r; };
  let orders = 0;
  for (const ord of all) {
    const x = extra.get(ord.id), rto = isRto(x) && ord.status !== "cancelled" && ord.status !== "refunded";
    const goods = ord.lines.reduce((n, l) => n + l.qty * l.unitPaise, 0) || 1;
    if (rto) { // parcel came back: no sale, its units and the out-and-back courier cost are shared over the lines by value
      const loss = (x?.shipCostPaise ?? o.courierPaise) + o.courierPaise;
      for (const l of ord.lines) { const r = get(l.name), c = costs.has(l.lineKey); r.returnedUnits += l.qty; if (c) r.returnLossPaise += Math.round((loss * l.qty * l.unitPaise) / goods); }
      continue;
    }
    if (isRto(x) || !counts(ord)) continue;
    const net = Math.max(0, ord.totalPaise - ord.refundedPaise);
    if (!net || ord.totalPaise <= 0) continue;
    orders++;
    const fee = ord.method === "online" ? Math.round(ord.totalPaise * feeRate) : 0;
    for (const l of ord.lines) {
      const gross = l.qty * l.unitPaise, afterDiscount = gross - (ord.discountPaise * gross) / goods;
      const revenue = Math.round(((afterDiscount * net) / ord.totalPaise) * 100 / (100 + rate));
      const unit = costs.get(l.lineKey), r = get(l.name);
      r.units += l.qty; r.revenuePaise += revenue;
      if (unit === undefined) r.unitsNoCost += l.qty;
      else { r.revenueCostedPaise += revenue; r.costPaise += unit * l.qty; r.feePaise += Math.round((fee * gross) / goods); }
    }
  }
  const rows: ProductProfit[] = [...acc.values()].filter((r) => r.units > 0 || r.returnedUnits > 0).map((r) => {
    const known = r.revenueCostedPaise > 0 || r.costPaise > 0;
    const profit = known ? r.revenueCostedPaise - r.costPaise - r.feePaise - r.returnLossPaise : null;
    return { ...r, profitPaise: profit, marginPct: profit === null ? null : pct(profit, r.revenueCostedPaise) };
  }).sort((a, b) => (b.profitPaise ?? -Infinity) - (a.profitPaise ?? -Infinity) || b.revenuePaise - a.revenuePaise);
  const costed = rows.filter((r) => r.profitPaise !== null);
  const best = costed.find((r) => (r.profitPaise ?? 0) > 0) ?? null;
  // "Sells well but earns little": top half by units (at least 2 sold) whose margin is under 10% or negative, while others earn more
  const byUnits = [...costed].filter((r) => r.units >= 2).sort((a, b) => b.units - a.units), top = byUnits.slice(0, Math.max(1, Math.ceil(byUnits.length / 2)));
  const lowEarners = costed.length >= 2 ? top.filter((r) => r.marginPct !== null && r.marginPct < 10).map((r) => r.name) : [];
  return { rows, costMissing: rows.filter((r) => r.unitsNoCost > 0).map((r) => r.name), bestProfit: best?.name ?? null, lowEarners, totalProfitPaise: costed.reduce((n, r) => n + (r.profitPaise ?? 0), 0), orders };
}
