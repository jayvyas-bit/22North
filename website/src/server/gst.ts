import "server-only";
import { hsnFor, SHIPPING_SAC } from "./hsn";
import { orders } from "./orders";
import { supabase, supabaseConfigured } from "./supabase";

// Shared by the GST report, the settlements screen and the profit panel. All money is integer paise.
export type FinLine = { lineKey: string; name: string; qty: number; unitPaise: number };
export type FinOrder = {
  id: string; status: string; method: "online" | "cod"; email: string; state: string; createdAt: string; // createdAt is the original timestamp
  totalPaise: number; subtotalPaise: number; shippingPaise: number; codFeePaise: number; discountPaise: number; refundedPaise: number;
  invoiceNo: string | null; codConfirmed: boolean; codRemitted: boolean; paymentRef: string | null; lines: FinLine[];
};
export type Loaded = { orders: FinOrder[]; truncated: boolean; missing: string[] };

const IST = 5.5 * 3600_000;
export const istDate = (ts: string) => new Date(Date.parse(ts) + IST).toISOString().slice(0, 10);
export const validDate = (s: string | null) => (s && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s)) ? s : null);
export const gstRate = () => Math.min(40, Math.max(0, Number(process.env.GST_RATE_PERCENT ?? "18") || 0));
export const sellerState = () => (process.env.SELLER_STATE ?? "Maharashtra").trim();

/** The one rule for "is this a sale for tax purposes". Online: once paid. Cash on delivery: once confirmed with the customer or dispatched. Cancelled, refunded and unpaid are never counted. */
export function counts(o: Pick<FinOrder, "status" | "method" | "codConfirmed">): boolean {
  if (["paid", "packed", "shipped", "delivered"].includes(o.status)) return o.method === "online" || o.status !== "paid" || o.codConfirmed;
  if (o.status === "placed") return o.method === "cod" && o.codConfirmed;
  return false;
}

const BASE = "id,status,method,email,ship_state,created_at,total_paise,subtotal_paise,shipping_paise,cod_fee_paise,discount_paise,refunded_paise,payment_ref,order_lines(line_key,name,qty,unit_paise)";
const OPT = ",invoice_no,cod_confirmed_at,cod_remitted_at"; // columns that come from later migrations
const toFin = (r: any): FinOrder => ({
  id: r.id, status: r.status, method: r.method, email: r.email, state: r.ship_state ?? "", createdAt: r.created_at,
  totalPaise: r.total_paise, subtotalPaise: r.subtotal_paise, shippingPaise: r.shipping_paise, codFeePaise: r.cod_fee_paise, discountPaise: r.discount_paise ?? 0, refundedPaise: r.refunded_paise ?? 0,
  invoiceNo: r.invoice_no ?? null, codConfirmed: !!r.cod_confirmed_at, codRemitted: !!r.cod_remitted_at, paymentRef: r.payment_ref ?? null,
  lines: (r.order_lines ?? []).map((l: any) => ({ lineKey: l.line_key, name: l.name, qty: l.qty, unitPaise: l.unit_paise })),
});

/** Orders created between two dates (inclusive, India time). Works before the newer migrations are run: missing columns are reported in `missing`, not fatal. */
export async function loadFinanceOrders(from: string, to: string): Promise<Loaded> {
  if (!supabaseConfigured()) {
    const all = await orders.list(2000);
    const ex = await orders.extras(all.map((o) => o.id)).catch(() => new Map<string, { refundedPaise: number; state: string }>());
    const rows = all.filter((o) => istDate(o.createdAt) >= from && istDate(o.createdAt) <= to).map((o): FinOrder => ({
      id: o.id, status: o.status, method: o.method, email: o.email, state: ex.get(o.id)?.state ?? "", createdAt: o.createdAt, totalPaise: o.totalPaise, subtotalPaise: o.subtotalPaise,
      shippingPaise: o.shippingPaise, codFeePaise: o.codFeePaise ?? 0, discountPaise: o.discountPaise ?? 0, refundedPaise: ex.get(o.id)?.refundedPaise ?? 0, invoiceNo: null, codConfirmed: !!(o as { codConfirmed?: boolean }).codConfirmed, codRemitted: false, paymentRef: null,
      lines: o.lines.map((l) => ({ lineKey: "", name: l.name, qty: l.qty, unitPaise: l.unitPaise })),
    }));
    return { orders: rows, truncated: false, missing: [] };
  }
  const lo = `${from}T00:00:00+05:30`, hi = `${to}T23:59:59.999+05:30`;
  const run = async (cols: string) => {
    const out: any[] = [];
    for (let at = 0; at < 5000; at += 1000) {
      const { data, error } = await supabase().from("orders").select(cols).gte("created_at", lo).lte("created_at", hi).order("created_at", { ascending: true }).range(at, at + 999);
      if (error) return { error: error.message, rows: out };
      out.push(...(data ?? []));
      if ((data?.length ?? 0) < 1000) return { error: null, rows: out };
    }
    return { error: null, rows: out, truncated: true };
  };
  let r = await run(BASE + OPT), missing: string[] = [];
  if (r.error) { missing = ["invoice numbers, COD confirmation or COD remittance (run the latest database updates)"]; r = await run(BASE); }
  if (r.error) throw new Error(r.error);
  return { orders: r.rows.map(toFin), truncated: !!(r as { truncated?: boolean }).truncated, missing };
}

// ---------- GST maths ----------
export type Comp = { hsn: string; kind: "goods" | "shipping" | "cod"; label: string; qty: number; grossPaise: number };
export type Tax = { taxable: number; cgst: number; sgst: number; igst: number };
const split = (gross: number, rate: number, within: boolean): Tax => {
  const taxable = Math.round((gross * 100) / (100 + rate)), tax = gross - taxable;
  const c = within ? Math.floor(tax / 2) : 0;
  return { taxable, cgst: c, sgst: within ? tax - c : 0, igst: within ? 0 : tax };
};

/** What the customer paid, broken into goods (by HSN code), delivery and COD fee, with the discount spread over the goods. Always adds up to the order total. */
export function components(o: FinOrder): Comp[] {
  const goods = new Map<string, Comp>();
  for (const l of o.lines) { const h = hsnFor(l.name), c = goods.get(h) ?? { hsn: h, kind: "goods" as const, label: "Goods", qty: 0, grossPaise: 0 }; c.qty += l.qty; c.grossPaise += l.qty * l.unitPaise; goods.set(h, c); }
  const g = [...goods.values()], gsum = g.reduce((n, c) => n + c.grossPaise, 0);
  let left = Math.min(o.discountPaise, gsum);
  g.forEach((c, i) => { const d = i === g.length - 1 ? left : Math.min(left, Math.round((o.discountPaise * c.grossPaise) / (gsum || 1))); c.grossPaise -= d; left -= d; });
  const out: Comp[] = [...g];
  if (o.shippingPaise) out.push({ hsn: SHIPPING_SAC, kind: "shipping", label: "Delivery charges", qty: 0, grossPaise: o.shippingPaise });
  if (o.codFeePaise) out.push({ hsn: SHIPPING_SAC, kind: "cod", label: "Cash on delivery fee", qty: 0, grossPaise: o.codFeePaise });
  const diff = o.totalPaise - out.reduce((n, c) => n + c.grossPaise, 0); // gift cards or rounding: keep the total honest
  if (diff && out.length) out[0].grossPaise += diff;
  return out;
}

export type InvoiceRow = { invoiceNo: string; orderId: string; date: string; state: string; within: boolean; method: string; grossPaise: number; refundPaise: number; netPaise: number; shippingGrossPaise: number; rate: number } & Tax;
export type HsnRow = { hsn: string; what: string; qty: number; rate: number } & Tax & { grossPaise: number };
export type GstReport = {
  rate: number; sellerState: string; gstin: string; orders: number; excluded: number; invoices: InvoiceRow[]; byHsn: HsnRow[]; byRate: ({ rate: number; grossPaise: number } & Tax)[];
  totals: { grossPaise: number; refundPaise: number; netPaise: number } & Tax; shipping: { grossPaise: number } & Tax;
  invoiceRange: { first: string; last: string; withoutNumber: number }; refundedOrders: number;
};

export function buildGst(all: FinOrder[], o: { rate: number; sellerState: string; gstin?: string }): GstReport {
  const sel = all.filter(counts).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const home = o.sellerState.trim().toLowerCase();
  const zero = (): Tax => ({ taxable: 0, cgst: 0, sgst: 0, igst: 0 });
  const add = (a: Tax, b: Tax) => { a.taxable += b.taxable; a.cgst += b.cgst; a.sgst += b.sgst; a.igst += b.igst; };
  const hsn = new Map<string, HsnRow>(), invoices: InvoiceRow[] = [];
  const shipping = { grossPaise: 0, ...zero() }, totals = { grossPaise: 0, refundPaise: 0, netPaise: 0, ...zero() };
  let refundedOrders = 0, excluded = 0;
  for (const ord of sel) {
    const net = Math.max(0, ord.totalPaise - ord.refundedPaise);
    if (ord.totalPaise <= 0) { excluded++; continue; }
    if (ord.refundedPaise > 0) refundedOrders++;
    const within = ord.state.trim().toLowerCase() === home;
    const comps = components(ord).map((c) => ({ ...c, net: Math.round((c.grossPaise * net) / ord.totalPaise) }));
    const off = net - comps.reduce((n, c) => n + c.net, 0);
    if (off && comps.length) comps.reduce((a, b) => (b.net > a.net ? b : a)).net += off; // rounding lands on the biggest line
    const inv: InvoiceRow = { invoiceNo: ord.invoiceNo ?? "", orderId: ord.id, date: istDate(ord.createdAt), state: ord.state, within, method: ord.method, grossPaise: ord.totalPaise, refundPaise: Math.min(ord.refundedPaise, ord.totalPaise), netPaise: net, shippingGrossPaise: 0, rate: o.rate, ...zero() };
    for (const c of comps) {
      const t = split(c.net, o.rate, within);
      add(inv, t);
      if (c.kind !== "goods") { inv.shippingGrossPaise += c.net; shipping.grossPaise += c.net; add(shipping, t); }
      const k = `${c.hsn}|${c.kind === "goods" ? "g" : "s"}`, row = hsn.get(k) ?? { hsn: c.hsn, what: c.kind === "goods" ? "Goods" : "Delivery and COD fee (service)", qty: 0, rate: o.rate, grossPaise: 0, ...zero() };
      row.qty += c.qty; row.grossPaise += c.net; add(row, t); hsn.set(k, row);
    }
    totals.grossPaise += inv.grossPaise; totals.refundPaise += inv.refundPaise; totals.netPaise += net; add(totals, inv);
    invoices.push(inv);
  }
  const rates = new Map<number, { rate: number; grossPaise: number } & Tax>();
  for (const i of invoices) { const r = rates.get(i.rate) ?? { rate: i.rate, grossPaise: 0, ...zero() }; r.grossPaise += i.netPaise; add(r, i); rates.set(i.rate, r); }
  const numbered = invoices.map((i) => i.invoiceNo).filter(Boolean).sort();
  return {
    rate: o.rate, sellerState: o.sellerState, gstin: o.gstin ?? "", orders: invoices.length, excluded, invoices, byHsn: [...hsn.values()].sort((a, b) => a.hsn.localeCompare(b.hsn)), byRate: [...rates.values()],
    totals, shipping, invoiceRange: { first: numbered[0] ?? "", last: numbered[numbered.length - 1] ?? "", withoutNumber: invoices.length - numbered.length }, refundedOrders,
  };
}
