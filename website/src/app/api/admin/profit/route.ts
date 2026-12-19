import { requireAdmin } from "../../../../server/admin";
import { gstRate, loadFinanceOrders, validDate } from "../../../../server/gst";
import { buildProfit, loadCosts } from "../../../../server/profit";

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
    return Response.json({ ...buildProfit(l.orders, c.costs, gstRate()), costsReady: c.ready, truncated: l.truncated }, { headers: H });
  } catch (e) {
    console.error("profit failed", e instanceof Error ? e.message : e);
    return Response.json({ error: "failed" }, { status: 500, headers: H });
  }
}
