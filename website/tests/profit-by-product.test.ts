import test from "node:test";
import assert from "node:assert/strict";
import type { FinOrder } from "../src/server/gst";
import { buildProfitByProduct } from "../src/server/profit-by-product";

const ord = (o: Partial<FinOrder> = {}): FinOrder => ({
  id: "22N-A", status: "paid", method: "online", email: "a@b.in", state: "Gujarat", createdAt: "2026-04-10T06:00:00Z",
  totalPaise: 118000, subtotalPaise: 100000, shippingPaise: 0, codFeePaise: 0, discountPaise: 0, refundedPaise: 0, invoiceNo: null, codConfirmed: false, codRemitted: false, paymentRef: "p",
  lines: [{ lineKey: "a", name: "Candle", qty: 1, unitPaise: 118000 }], ...o,
});
const O = { feePct: 2, courierPaise: 6000 };
const none = new Map();

test("profit = revenue - cost - fee share; GST removed", () => {
  const r = buildProfitByProduct([ord()], new Map([["a", 40000]]), 18, none, O);
  const c = r.rows[0];
  assert.equal(c.revenuePaise, 100000);
  assert.equal(c.feePaise, 2360);
  assert.equal(c.profitPaise, 100000 - 40000 - 2360);
  assert.equal(c.marginPct, 57.6);
  assert.equal(r.bestProfit, "Candle");
});

test("COD has no payment fee; cancelled and unpaid are left out", () => {
  const r = buildProfitByProduct([ord({ method: "cod", status: "shipped" }), ord({ id: "x", status: "cancelled" }), ord({ id: "y", status: "awaiting_payment" })], new Map([["a", 40000]]), 18, none, O);
  assert.equal(r.rows[0].units, 1);
  assert.equal(r.rows[0].feePaise, 0);
});

test("missing cost price: no profit, no margin, listed as missing, not the best earner", () => {
  const r = buildProfitByProduct([ord(), ord({ id: "b", lines: [{ lineKey: "b", name: "Dhoop", qty: 1, unitPaise: 118000 }] })], new Map([["a", 40000]]), 18, none, O);
  const d = r.rows.find((x) => x.name === "Dhoop")!;
  assert.equal(d.profitPaise, null); assert.equal(d.marginPct, null);
  assert.deepEqual(r.costMissing, ["Dhoop"]);
  assert.equal(r.bestProfit, "Candle");
  assert.equal(r.rows[0].name, "Candle"); // unknown profit sorts last
});

test("returned parcels are no sale: units counted as returned, courier loss shared by value", () => {
  const r = buildProfitByProduct([ord({ id: "r" })], new Map([["a", 40000]]), 18, new Map([["r", { issue: "rto_delivered" }]]), O);
  assert.equal(r.rows[0].units, 0);
  assert.equal(r.rows[0].returnedUnits, 1);
  assert.equal(r.rows[0].returnLossPaise, 12000);
  assert.equal(r.rows[0].profitPaise, null); // nothing sold, so no margin to show
  assert.equal(r.orders, 0);
});

test("flags a popular product that earns little; empty data is safe", () => {
  const lines = [{ lineKey: "a", name: "Cheap", qty: 5, unitPaise: 11800 }, { lineKey: "b", name: "Rich", qty: 1, unitPaise: 118000 }];
  const r = buildProfitByProduct([ord({ totalPaise: 177000, lines })], new Map([["a", 9500], ["b", 20000]]), 18, none, O);
  assert.deepEqual(r.lowEarners, ["Cheap"]);
  assert.equal(r.bestProfit, "Rich");
  const e = buildProfitByProduct([], new Map(), 18, none, O);
  assert.deepEqual(e.rows, []); assert.equal(e.bestProfit, null);
});

test("rounding keeps integers", () => {
  const r = buildProfitByProduct([ord({ totalPaise: 33333, lines: [{ lineKey: "a", name: "C", qty: 3, unitPaise: 11111 }] })], new Map([["a", 3333]]), 18, none, O);
  for (const k of ["revenuePaise", "costPaise", "feePaise", "profitPaise"] as const) assert.ok(Number.isInteger(r.rows[0][k]!));
});
