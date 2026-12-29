import "server-only";
import { razorpayConfigured } from "./razorpay";
import { counts, istDate, type FinOrder } from "./gst";

// Razorpay money checks. Everything is integer paise.
export type Pay = { amount: number; status: string; fee: number; tax: number; amountRefunded: number };
export type Recon = { settlementId: string; utr: string; settledAt: number; credit: number; debit: number };
export type SettleStatus = "settled" | "pending" | "mismatch" | "unknown" | "refunded";
export type Verdict = { status: SettleStatus; reason: string; expectedNetPaise: number | null; settledNetPaise: number | null };
const TOLERANCE = 100; // one rupee of rounding is not a mismatch

/** Decides settled / pending / mismatch for one online order from what we recorded and what Razorpay says. */
export function classify(o: { totalPaise: number; refundedPaise: number; hasPayId: boolean }, pay: Pay | null, recon: Recon | null): Verdict {
  const none = { expectedNetPaise: null, settledNetPaise: null };
  if (!o.hasPayId) return { status: "unknown", reason: "No Razorpay payment id on this order, so it cannot be matched.", ...none };
  if (!pay) return { status: "unknown", reason: "Razorpay did not return this payment. Press Refresh to try again.", ...none };
  const expected = pay.amount - pay.amountRefunded - pay.fee - pay.tax;
  const base = { expectedNetPaise: expected, settledNetPaise: null };
  if (pay.status !== "captured" && pay.status !== "refunded") return { status: "mismatch", reason: `Razorpay shows this payment as "${pay.status}", not paid.`, ...base };
  if (pay.amount !== o.totalPaise) return { status: "mismatch", reason: "The amount at Razorpay is different from the order total.", ...base };
  if (Math.abs(pay.amountRefunded - o.refundedPaise) > 0) return { status: "mismatch", reason: "Refunds recorded here and at Razorpay do not match.", ...base };
  if (pay.status === "refunded" || pay.amountRefunded >= pay.amount) return { status: "refunded", reason: "Fully refunded.", ...base };
  if (!recon) return { status: "pending", reason: "Paid, but Razorpay has not put it in a payout yet.", ...base };
  // Razorpay's payout line is sometimes already net of fees and sometimes the full amount; handle both.
  const net = Math.abs(recon.credit - pay.amount) <= 1 ? recon.credit - pay.fee - pay.tax - recon.debit : recon.credit - recon.debit;
  if (Math.abs(net - expected) > TOLERANCE) return { status: "mismatch", reason: "The payout amount is different from what we expected after fees and refunds.", expectedNetPaise: expected, settledNetPaise: net };
  return { status: "settled", reason: "Paid out to your bank.", expectedNetPaise: expected, settledNetPaise: net };
}

const auth = () => "Basic " + btoa(`${process.env.RAZORPAY_KEY_ID}:${process.env.RAZORPAY_KEY_SECRET}`);
async function rzp(path: string): Promise<any> {
  const res = await fetch("https://api.razorpay.com" + path, { headers: { authorization: auth() }, cache: "no-store", signal: AbortSignal.timeout(15_000) });
  const j: any = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`razorpay ${res.status}: ${j?.error?.description ?? "no detail"}`);
  return j;
}

/** Payout lines per payment, for each month that could contain this period's payouts. */
async function reconFor(months: [number, number][]): Promise<Map<string, Recon>> {
  const out = new Map<string, Recon>();
  for (const [y, m] of months) {
    for (let skip = 0; skip < 500; skip += 100) {
      const j = await rzp(`/v1/settlements/recon/combined?year=${y}&month=${m}&count=100&skip=${skip}`);
      for (const it of (j.items ?? []) as { type?: string; entity_id?: string; payment_id?: string; settlement_id?: string; settlement_utr?: string; settled_at?: number; credit?: number | string; debit?: number | string }[]) {
        const id: string | undefined = it.type === "payment" ? it.entity_id : it.payment_id;
        if (!id || !it.settlement_id) continue;
        const r = out.get(id) ?? { settlementId: it.settlement_id, utr: it.settlement_utr ?? "", settledAt: it.settled_at ?? 0, credit: 0, debit: 0 };
        r.credit += it.type === "payment" ? Number(it.credit ?? 0) : 0; r.debit += Number(it.debit ?? 0);
        out.set(id, r);
      }
      if ((j.items?.length ?? 0) < 100) break;
    }
  }
  return out;
}

const monthsBetween = (from: string, to: string): [number, number][] => {
  const out: [number, number][] = [], end = new Date(Math.min(Date.now(), Date.parse(to) + 45 * 86_400_000));
  let y = Number(from.slice(0, 4)), m = Number(from.slice(5, 7));
  while ((y < end.getUTCFullYear() || (y === end.getUTCFullYear() && m <= end.getUTCMonth() + 1)) && out.length < 14) { out.push([y, m]); if (++m > 12) { m = 1; y++; } }
  return out;
};

export type OnlineRow = { id: string; date: string; email: string; totalPaise: number; refundedPaise: number; payId: string; feePaise: number | null; taxPaise: number | null; settlementId: string; utr: string; settledOn: string } & Verdict;
export type CodRow = { id: string; date: string; email: string; status: string; amountPaise: number; delivered: boolean; remitted: boolean };
export type SettlementReport = {
  configured: boolean; error: string; checked: number; skipped: number;
  online: OnlineRow[]; cod: CodRow[];
  summary: { settled: number; pending: number; mismatch: number; unknown: number; grossPaise: number; feePaise: number; refundPaise: number; expectedNetPaise: number; pendingNetPaise: number; codWaitingPaise: number; codWaiting: number };
};

export async function buildSettlements(all: FinOrder[], from: string, to: string): Promise<SettlementReport> {
  const mine = all.filter((o) => o.method === "online" && (counts(o) || o.status === "refunded" || o.paymentRef?.startsWith("pay_")));
  const cod = all.filter((o) => o.method === "cod" && ["shipped", "delivered"].includes(o.status)).map((o): CodRow => ({ id: o.id, date: istDate(o.createdAt), email: o.email, status: o.status, amountPaise: Math.max(0, o.totalPaise - o.refundedPaise), delivered: o.status === "delivered", remitted: o.codRemitted }));
  const rep: SettlementReport = { configured: razorpayConfigured(), error: "", checked: 0, skipped: 0, online: [], cod, summary: { settled: 0, pending: 0, mismatch: 0, unknown: 0, grossPaise: 0, feePaise: 0, refundPaise: 0, expectedNetPaise: 0, pendingNetPaise: 0, codWaitingPaise: 0, codWaiting: 0 } };
  for (const c of cod) if (c.delivered && !c.remitted) { rep.summary.codWaiting++; rep.summary.codWaitingPaise += c.amountPaise; }
  const blank = (o: FinOrder, v: Verdict): OnlineRow => ({ id: o.id, date: istDate(o.createdAt), email: o.email, totalPaise: o.totalPaise, refundedPaise: o.refundedPaise, payId: o.paymentRef?.startsWith("pay_") ? o.paymentRef : "", feePaise: null, taxPaise: null, settlementId: "", utr: "", settledOn: "", ...v });
  if (!rep.configured) { rep.online = mine.map((o) => blank(o, { status: "unknown", reason: "Razorpay keys are not set up.", expectedNetPaise: null, settledNetPaise: null })); return rep; }
  let recon = new Map<string, Recon>();
  try { recon = await reconFor(monthsBetween(from, to)); } catch (e) { rep.error = e instanceof Error ? e.message : "razorpay error"; }
  // Fee and tax per payment. Capped so one refresh stays quick; the rest are shown as "not checked".
  const pays = new Map<string, Pay | null>(), ids = [...new Set(mine.map((o) => o.paymentRef).filter((p): p is string => !!p && p.startsWith("pay_")))];
  const LIMIT = 120;
  for (let i = 0; i < Math.min(ids.length, LIMIT); i += 6) {
    await Promise.all(ids.slice(i, i + 6).map(async (id) => {
      try { const j = await rzp(`/v1/payments/${encodeURIComponent(id)}`); pays.set(id, { amount: j.amount, status: j.status, fee: j.fee ?? 0, tax: j.tax ?? 0, amountRefunded: j.amount_refunded ?? 0 }); }
      catch (e) { pays.set(id, null); if (!rep.error) rep.error = e instanceof Error ? e.message : "razorpay error"; }
    }));
  }
  rep.checked = Math.min(ids.length, LIMIT); rep.skipped = Math.max(0, ids.length - LIMIT);
  const s = rep.summary;
  for (const o of mine) {
    const id = o.paymentRef?.startsWith("pay_") ? o.paymentRef : "", pay = id ? pays.get(id) ?? null : null, rc = id ? recon.get(id) ?? null : null;
    const v = classify({ totalPaise: o.totalPaise, refundedPaise: o.refundedPaise, hasPayId: !!id }, pay, rc);
    if (id && !pays.has(id)) { v.status = "unknown"; v.reason = "Not checked yet (too many orders for one refresh). Narrow the dates."; }
    const row = blank(o, v);
    if (pay) { row.feePaise = pay.fee; row.taxPaise = pay.tax; }
    if (rc) { row.settlementId = rc.settlementId; row.utr = rc.utr; row.settledOn = rc.settledAt ? new Date(rc.settledAt * 1000).toISOString().slice(0, 10) : ""; }
    rep.online.push(row);
    if (v.status === "settled") s.settled++; else if (v.status === "pending") { s.pending++; s.pendingNetPaise += v.expectedNetPaise ?? 0; } else if (v.status === "mismatch") s.mismatch++; else if (v.status === "unknown") s.unknown++;
    if (pay) { s.grossPaise += pay.amount; s.feePaise += pay.fee + pay.tax; s.refundPaise += pay.amountRefunded; s.expectedNetPaise += v.expectedNetPaise ?? 0; }
  }
  return rep;
}
