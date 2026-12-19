import { requireAdmin } from "../../../../server/admin";
import { gstRate, loadFinanceOrders, validDate } from "../../../../server/gst";
import { loadCostExtra } from "../../../../server/order-cost";
import { buildProfitByProduct } from "../../../../server/profit-by-product";
import { buildProfit, loadCosts } from "../../../../server/profit";
import { getSettings } from "../../../../server/settings";

export const dynamic = "force-dynamic";
export const maxDuration = 30;
const H = { "cache-control": "no-store" };

// Revenue, cost of goods and margin per product for a date range (?from=&to=).
export async function GET(req: Request) {
  if (!(await requireAdmin(req))) return Response.json({ error: "forbidden" }, { status: 403, headers: H });
  const q = new URL(req.url).searchParams;
  const from = validDate(q.get("from")), to = validDate(q.get("to"));
  if (!from || !to || from > to) return Response.json({ error: "invalid_dates" }, { status: 422, headers: H });
  try {
    const [l, c] = await Promise.all([loadFinanceOrders(from, to), loadCosts()]);
    if (q.get("by") === "product") { // ?by=product: profit per product with estimated fee and returned-parcel shares
      const [cfg, extra] = await Promise.all([getSettings(), loadCostExtra(l.orders.map((o) => o.id))]);
      return Response.json({ ...buildProfitByProduct(l.orders, c.costs, gstRate(), extra, { feePct: cfg.gatewayFeePct, courierPaise: cfg.courierCostRupees * 100 }), feePct: cfg.gatewayFeePct, costsReady: c.ready, truncated: l.truncated }, { headers: H });
    }
    return Response.json({ ...buildProfit(l.orders, c.costs, gstRate()), costsReady: c.ready, truncated: l.truncated }, { headers: H });
  } catch (e) {
    console.error("profit failed", e instanceof Error ? e.message : e);
    return Response.json({ error: "failed" }, { status: 500, headers: H });
  }
}
