import { requireAdmin } from "../../../../server/admin";
import { loadFinanceOrders, validDate } from "../../../../server/gst";
import { buildOrderCost, loadCostExtra } from "../../../../server/order-cost";
import { getSettings } from "../../../../server/settings";

export const dynamic = "force-dynamic";
export const maxDuration = 30;
const H = { "cache-control": "no-store" };

// Estimated payment fees, courier charges and returned parcels for a date range (?from=&to=).
export async function GET(req: Request) {
  if (!(await requireAdmin(req))) return Response.json({ error: "forbidden" }, { status: 403, headers: H });
  const q = new URL(req.url).searchParams;
  const from = validDate(q.get("from")), to = validDate(q.get("to"));
  if (!from || !to || from > to) return Response.json({ error: "invalid_dates" }, { status: 422, headers: H });
  try {
    const [l, cfg] = await Promise.all([loadFinanceOrders(from, to), getSettings()]);
    const extra = await loadCostExtra(l.orders.map((o) => o.id));
    return Response.json({ ...buildOrderCost(l.orders, extra, { feePct: cfg.gatewayFeePct, courierPaise: cfg.courierCostRupees * 100 }), feePct: cfg.gatewayFeePct, courierRupees: cfg.courierCostRupees, truncated: l.truncated }, { headers: H });
  } catch (e) {
    console.error("order cost failed", e instanceof Error ? e.message : e);
    return Response.json({ error: "failed" }, { status: 500, headers: H });
  }
}
