import { requireAdmin } from "../../../../server/admin";
import { orders } from "../../../../server/orders";

export const dynamic = "force-dynamic";
export const maxDuration = 30;
const H = { "cache-control": "no-store" };
const COUNTED = ["placed", "paid", "packed", "shipped", "delivered"]; // cancelled, refunded and unpaid online orders are not sales

// Sales figures for a date range (?from=YYYY-MM-DD&to=YYYY-MM-DD). Prices include GST, so tax is backed out the same way the invoice does it.
export async function GET(req: Request) {
  if (!(await requireAdmin(req, "reports.view"))) return Response.json({ error: "forbidden" }, { status: 403, headers: H });
  const q = new URL(req.url).searchParams;
  const ok = (s: string | null) => (s && /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : null);
  const from = ok(q.get("from")), to = ok(q.get("to"));
  const rate = Math.min(40, Math.max(0, Number(process.env.GST_RATE_PERCENT ?? "18") || 0));
  const sellerState = (process.env.SELLER_STATE ?? "Maharashtra").trim().toLowerCase();
  const all = await orders.list(2000);
  const sel = all.filter((o) => COUNTED.includes(o.status) && (!from || o.createdAt.slice(0, 10) >= from) && (!to || o.createdAt.slice(0, 10) <= to));
  const extra = await orders.extras(sel.map((o) => o.id)).catch(() => new Map<string, { refundedPaise: number; state: string }>());
  const rows = sel.map((o, i) => {
    const net = Math.max(0, o.totalPaise - (extra.get(o.id)?.refundedPaise ?? 0)); // partial refunds come off the sale
    const taxable = Math.round((net * 100) / (100 + rate)), tax = net - taxable;
    const state = extra.get(o.id)?.state ?? "";
    const within = state.trim().toLowerCase() === sellerState;
    return { id: o.id, date: o.createdAt.slice(0, 10), email: o.email, state, method: o.method, status: o.status, coupon: o.couponCode ?? "", totalPaise: net, discountPaise: o.discountPaise ?? 0, shippingPaise: o.shippingPaise, taxablePaise: taxable, cgstPaise: within ? Math.floor(tax / 2) : 0, sgstPaise: within ? tax - Math.floor(tax / 2) : 0, igstPaise: within ? 0 : tax };
  });
  const prod = new Map<string, { units: number; paise: number }>();
  for (const o of sel) for (const l of o.lines) { const p = prod.get(l.name) ?? { units: 0, paise: 0 }; p.units += l.qty; p.paise += l.qty * l.unitPaise; prod.set(l.name, p); }
  const cust = new Map<string, { orders: number; paise: number; last: string }>();
  for (const r of rows) { const c = cust.get(r.email.toLowerCase()) ?? { orders: 0, paise: 0, last: "" }; c.orders++; c.paise += r.totalPaise; if (r.date > c.last) c.last = r.date; cust.set(r.email.toLowerCase(), c); }
  const sum = (k: "totalPaise" | "taxablePaise" | "cgstPaise" | "sgstPaise" | "igstPaise") => rows.reduce((n, r) => n + r[k], 0);
  const buyers = [...cust.entries()];
  return Response.json({
    rate, truncated: all.length >= 2000,
    summary: { orders: rows.length, totalPaise: sum("totalPaise"), taxablePaise: sum("taxablePaise"), cgstPaise: sum("cgstPaise"), sgstPaise: sum("sgstPaise"), igstPaise: sum("igstPaise"), customers: buyers.length, repeatCustomers: buyers.filter(([, c]) => c.orders > 1).length },
    products: [...prod.entries()].map(([name, p]) => ({ name, ...p })).sort((a, b) => b.paise - a.paise),
    repeat: buyers.filter(([, c]) => c.orders > 1).map(([email, c]) => ({ email, ...c })).sort((a, b) => b.orders - a.orders).slice(0, 50),
    rows,
  }, { headers: H });
}
