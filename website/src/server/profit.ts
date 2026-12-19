import "server-only";
import { counts, type FinOrder } from "./gst";
import { supabase, supabaseConfigured } from "./supabase";

export type ProfitRow = { name: string; units: number; unitsNoCost: number; revenuePaise: number; revenueCostedPaise: number; costPaise: number; marginPaise: number; marginPct: number | null };
export type ProfitReport = { rows: ProfitRow[]; total: ProfitRow; coveragePct: number };

/** Cost prices by option key (p1-2-0). Empty, with `ready: false`, if the finance database update has not been run. */
export async function loadCosts(): Promise<{ costs: Map<string, number>; ready: boolean }> {
  if (!supabaseConfigured()) return { costs: new Map(), ready: false };
  const { data, error } = await supabase().from("product_costs").select("line_key,cost_paise");
  if (error) return { costs: new Map(), ready: false };
  return { costs: new Map((data ?? []).map((r: { line_key: string; cost_paise: number }) => [r.line_key, r.cost_paise])), ready: true };
}

const pct = (margin: number, rev: number) => (rev > 0 ? Math.round((margin / rev) * 1000) / 10 : null);
const finish = (r: Omit<ProfitRow, "marginPaise" | "marginPct">): ProfitRow => { const m = r.revenueCostedPaise - r.costPaise; return { ...r, marginPaise: m, marginPct: pct(m, r.revenueCostedPaise) }; };

/** Revenue is what customers paid for the goods, after discounts and refunds, without GST. Margin only looks at items that have a cost entered. */
export function buildProfit(all: FinOrder[], costs: Map<string, number>, rate: number): ProfitReport {
  const acc = new Map<string, Omit<ProfitRow, "marginPaise" | "marginPct">>();
  for (const o of all.filter(counts)) {
    const net = Math.max(0, o.totalPaise - o.refundedPaise);
    if (!net || o.totalPaise <= 0) continue;
    const goods = o.lines.reduce((n, l) => n + l.qty * l.unitPaise, 0) || 1;
    for (const l of o.lines) {
      const gross = l.qty * l.unitPaise, afterDiscount = gross - (o.discountPaise * gross) / goods;
      const revenue = Math.round(((afterDiscount * net) / o.totalPaise) * 100 / (100 + rate));
      const unit = costs.get(l.lineKey), r = acc.get(l.name) ?? { name: l.name, units: 0, unitsNoCost: 0, revenuePaise: 0, revenueCostedPaise: 0, costPaise: 0 };
      r.units += l.qty; r.revenuePaise += revenue;
      if (unit === undefined) r.unitsNoCost += l.qty; else { r.revenueCostedPaise += revenue; r.costPaise += unit * l.qty; }
      acc.set(l.name, r);
    }
  }
  const rows = [...acc.values()].map(finish).sort((a, b) => b.revenuePaise - a.revenuePaise);
  const sum = (k: "units" | "unitsNoCost" | "revenuePaise" | "revenueCostedPaise" | "costPaise") => rows.reduce((n, r) => n + r[k], 0);
  const total = finish({ name: "All products", units: sum("units"), unitsNoCost: sum("unitsNoCost"), revenuePaise: sum("revenuePaise"), revenueCostedPaise: sum("revenueCostedPaise"), costPaise: sum("costPaise") });
  return { rows, total, coveragePct: total.revenuePaise > 0 ? Math.round((total.revenueCostedPaise / total.revenuePaise) * 100) : 100 };
}
