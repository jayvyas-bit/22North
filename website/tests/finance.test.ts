import test from "node:test";
import assert from "node:assert/strict";
import { buildGst, counts, components, type FinOrder } from "../src/server/gst";
import { buildProfit } from "../src/server/profit";
import { classify } from "../src/server/settlements";

const base = (o: Partial<FinOrder> = {}): FinOrder => ({
  id: "22N-AAAAAAAA", status: "paid", method: "online", email: "a@b.in", state: "Gujarat", createdAt: "2026-04-10T06:00:00Z",
  totalPaise: 118000, subtotalPaise: 100000, shippingPaise: 18000, codFeePaise: 0, discountPaise: 0, refundedPaise: 0, invoiceNo: "22N/26-27/0001", codConfirmed: false, codRemitted: false, paymentRef: "pay_1",
  lines: [{ lineKey: "p1-0-0", name: "Stone candle", qty: 1, unitPaise: 100000 }], ...o,
});
const R = { rate: 18, sellerState: "Gujarat" };

test("which orders count as sales", () => {
  assert.equal(counts(base()), true);
  assert.equal(counts(base({ status: "awaiting_payment" })), false);
  assert.equal(counts(base({ status: "cancelled" })), false);
  assert.equal(counts(base({ status: "refunded" })), false);
  assert.equal(counts(base({ method: "cod", status: "placed" })), false);
  assert.equal(counts(base({ method: "cod", status: "placed", codConfirmed: true })), true);
  assert.equal(counts(base({ method: "cod", status: "shipped" })), true);
});

test("components add up to the order total, discount spread over goods", () => {
  const o = base({ discountPaise: 10000, totalPaise: 108000, lines: [{ lineKey: "a", name: "Stone candle", qty: 1, unitPaise: 60000 }, { lineKey: "b", name: "Sandal dhoop", qty: 1, unitPaise: 40000 }] });
  assert.equal(components(o).reduce((n, c) => n + c.grossPaise, 0), 108000);
});

test("intra-state splits CGST/SGST, inter-state is IGST, totals reconcile", () => {
  const a = buildGst([base()], R), b = buildGst([base({ state: "Delhi" })], R);
  assert.equal(a.totals.igst, 0); assert.ok(a.totals.cgst > 0); assert.ok(Math.abs(a.totals.cgst - a.totals.sgst) <= 1);
  assert.equal(b.totals.cgst + b.totals.sgst, 0);
  for (const r of [a, b]) assert.equal(r.totals.taxable + r.totals.cgst + r.totals.sgst + r.totals.igst, r.totals.netPaise);
  assert.equal(a.totals.netPaise, 118000);
});

test("partial refunds are netted and cancelled orders skipped", () => {
  const r = buildGst([base({ refundedPaise: 59000 }), base({ id: "22N-BBBBBBBB", status: "cancelled" })], R);
  assert.equal(r.orders, 1); assert.equal(r.totals.netPaise, 59000); assert.equal(r.totals.refundPaise, 59000);
  assert.equal(r.totals.taxable + r.totals.cgst + r.totals.sgst + r.totals.igst, 59000);
  assert.equal(r.invoiceRange.first, "22N/26-27/0001");
});

test("profit only counts items with a cost and flags the rest", () => {
  const o = base({ shippingPaise: 0, totalPaise: 100000, lines: [{ lineKey: "p1-0-0", name: "Stone candle", qty: 2, unitPaise: 25000 }, { lineKey: "p2-0-0", name: "Dhoop", qty: 1, unitPaise: 50000 }] });
  const p = buildProfit([o], new Map([["p1-0-0", 10000]]), 18);
  const c = p.rows.find((x) => x.name === "Stone candle")!, d = p.rows.find((x) => x.name === "Dhoop")!;
  assert.equal(c.costPaise, 20000); assert.equal(c.revenuePaise, Math.round(50000 * 100 / 118)); assert.ok(c.marginPct! > 50);
  assert.equal(d.marginPct, null); assert.equal(d.unitsNoCost, 1); assert.equal(p.total.unitsNoCost, 1); assert.equal(p.coveragePct, 50);
});

test("settlement verdicts", () => {
  const o = { totalPaise: 118000, refundedPaise: 0, hasPayId: true }, pay = { amount: 118000, status: "captured", fee: 2360, tax: 425, amountRefunded: 0 };
  assert.equal(classify({ ...o, hasPayId: false }, null, null).status, "unknown");
  assert.equal(classify(o, pay, null).status, "pending");
  assert.equal(classify(o, pay, { settlementId: "setl_1", utr: "x", settledAt: 1, credit: 118000 - 2785, debit: 0 }).status, "settled");
  assert.equal(classify(o, pay, { settlementId: "setl_1", utr: "x", settledAt: 1, credit: 100000, debit: 0 }).status, "mismatch");
  assert.equal(classify(o, { ...pay, amount: 117000 }, null).status, "mismatch");
  assert.equal(classify({ ...o, refundedPaise: 118000 }, { ...pay, amountRefunded: 118000, status: "refunded" }, null).status, "refunded");
});
