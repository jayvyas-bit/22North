import { requireAdmin } from "../../../../server/admin";
import { buildGst, gstRate, loadFinanceOrders, sellerState, validDate } from "../../../../server/gst";

export const dynamic = "force-dynamic";
export const maxDuration = 30;
const H = { "cache-control": "no-store" };

// GST register for a date range (?from=YYYY-MM-DD&to=YYYY-MM-DD). Read only; invoice numbers are shown as they stand, never assigned here.
export async function GET(req: Request) {
  if (!(await requireAdmin(req))) return Response.json({ error: "forbidden" }, { status: 403, headers: H });
  const q = new URL(req.url).searchParams;
  const from = validDate(q.get("from")), to = validDate(q.get("to"));
  if (!from || !to || from > to) return Response.json({ error: "invalid_dates" }, { status: 422, headers: H });
  try {
    const l = await loadFinanceOrders(from, to);
    const report = buildGst(l.orders, { rate: gstRate(), sellerState: sellerState(), gstin: process.env.BUSINESS_GSTIN ?? "" });
    return Response.json({ ...report, truncated: l.truncated, missing: l.missing }, { headers: H });
  } catch (e) {
    console.error("gst report failed", e instanceof Error ? e.message : e);
    return Response.json({ error: "failed" }, { status: 500, headers: H });
  }
}
