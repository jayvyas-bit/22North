import { allow, tooMany } from "../../../../../server/ratelimit";
import { orders } from "../../../../../server/orders";
import { signedInEmail } from "../../../../../server/stars";
import { hsnFor, SHIPPING_SAC } from "../../../../../server/hsn";

export const dynamic = "force-dynamic";
const H = { "cache-control": "no-store" };

// Invoice data for one order. Same rule as order lookup: the order id AND its email. Prices are GST-inclusive, so tax is backed out of them.
export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  if (!(await allow(req, "invoice", 30, 600))) return tooMany();
  const { id } = await ctx.params;
  // Signed-in customers prove it with their session; guests send the email in a header. The query form is only read for old links.
  const email = (await signedInEmail(req)) ?? (req.headers.get("x-order-email") ?? new URL(req.url).searchParams.get("email") ?? "").trim().toLowerCase();
  if (!(await allow(req, "invoice-id", 10, 600, id))) return tooMany(); // guessing one order's email is limited per order, whoever asks
  const o = /^22N-[0-9A-F]{8}$/.test(id) ? await orders.get(id) : null;
  if (!o || !email || o.email.toLowerCase() !== email) return Response.json({ error: "not_found" }, { status: 404, headers: H });
  if (!["paid", "packed", "shipped", "delivered", "placed"].includes(o.status)) return Response.json({ error: "not_ready" }, { status: 409, headers: H });
  const a = await orders.address(id).catch(() => null); // an address problem must not hide the whole invoice
  const invoiceNo = (await orders.invoiceNo(id).catch(() => null)) ?? o.id;
  const rate = Math.min(40, Math.max(0, Number(process.env.GST_RATE_PERCENT ?? "18") || 0));
  const sellerState = (process.env.SELLER_STATE ?? "Maharashtra").trim();
  const within = !!a && a.state.trim().toLowerCase() === sellerState.toLowerCase();
  const split = (gross: number) => { const taxable = Math.round((gross * 100) / (100 + rate)); return { taxable, tax: gross - taxable }; };
  const rows = [
    ...o.lines.map((l) => ({ label: `${l.name} × ${l.qty}`, hsn: hsnFor(l.name), gross: l.unitPaise * l.qty })),
    ...(o.discountPaise ? [{ label: `Discount${o.couponCode ? ` (${o.couponCode})` : ""}`, hsn: "", gross: -o.discountPaise }] : []),
    ...(o.shippingPaise ? [{ label: "Delivery", hsn: SHIPPING_SAC, gross: o.shippingPaise }] : []),
    ...(o.codFeePaise ? [{ label: "Cash on delivery fee", hsn: SHIPPING_SAC, gross: o.codFeePaise }] : []),
  ].map((r) => ({ ...r, ...split(r.gross) }));
  return Response.json({
    id: o.id, invoiceNo, date: o.createdAt, method: o.method, totalPaise: o.totalPaise, rate, within, rows,
    taxablePaise: rows.reduce((n, r) => n + r.taxable, 0), taxPaise: rows.reduce((n, r) => n + r.tax, 0),
    buyer: a ? { name: a.name, phone: a.phone, address: [a.line1, a.line2, a.city, a.state, a.pincode].filter(Boolean).join(", "), state: a.state } : null,
    seller: { name: process.env.BUSINESS_NAME ?? "", address: process.env.BUSINESS_ADDRESS ?? "", gstin: process.env.BUSINESS_GSTIN ?? "", state: sellerState },
  }, { headers: H });
}
