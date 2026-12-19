// Discount rules: percent cap, product / collection scope, free shipping, start date, first order, one use per customer.
import test, { before } from "node:test";
import assert from "node:assert/strict";
import { priceCart } from "../src/server/pricing";
import { discountPaise, checkCouponRow, eligibleBase, type Coupon, type CouponRow } from "../src/server/coupons";
import { getCatalog } from "../src/server/catalog";

type P = Awaited<ReturnType<typeof priceCart>>;
const ok = <T>(x: T | { error: string }): T => { assert.ok(!("error" in (x as any)), JSON.stringify(x)); return x as T; };
let A = { key: "", id: "", type: "", price: 0 }, B = { key: "", id: "", type: "", price: 0 };
before(async () => {
  const all = await getCatalog();
  const a = all[0], b = all.find((d) => d.type !== a.type) ?? all[1];
  const mk = (d: typeof a) => ({ key: `${d.id}-${d.scents[0] ?? 0}-0`, id: d.id, type: d.type, price: d.price * 100 });
  A = mk(a); B = mk(b);
});
const base = (o: Partial<Coupon> = {}): Coupon => ({ code: "T", kind: "percent", value: 10, minSubtotalPaise: 0, ...o });
const both = () => [{ key: A.key, qty: 1 }, { key: B.key, qty: 1 }];

test("percent code with a cap never takes off more than the cap", () => {
  assert.equal(discountPaise(base({ value: 50, maxDiscountPaise: 20_000 }), 100_000), 20_000);
  assert.equal(discountPaise(base({ value: 10, maxDiscountPaise: 20_000 }), 100_000), 10_000); // cap not reached
  assert.equal(discountPaise(base({ kind: "flat", value: 500, maxDiscountPaise: 100 }), 100_000), 50_000); // cap is for percent codes only
});
test("a code limited to a product only discounts that product", async () => {
  const c = base({ value: 50, productIds: [A.id] });
  const p = ok(await priceCart(both(), "online", "110001", c));
  assert.equal(p.discountPaise, Math.round(A.price / 2));
  assert.equal(p.totalPaise, p.subtotalPaise - p.discountPaise + p.shippingPaise);
});
test("a code limited to a collection only discounts that collection, flat codes never exceed it", async () => {
  const c = base({ value: 100, collections: [B.type], kind: "percent" });
  const p = ok(await priceCart(both(), "online", "110001", c));
  assert.equal(p.discountPaise, B.price);
  const f = ok(await priceCart(both(), "online", "110001", base({ kind: "flat", value: 100000, productIds: [A.id] })));
  assert.equal(f.discountPaise, A.price); // flat is capped at the eligible part, not the whole basket
});
test("a scoped code with nothing eligible in the bag gives no discount and is not recorded", async () => {
  const p = ok(await priceCart([{ key: A.key, qty: 1 }], "online", "110001", base({ productIds: ["p9999"] })));
  assert.equal(p.discountPaise, 0); assert.equal(p.couponCode, undefined);
});
test("the minimum order is judged on the whole basket even for a scoped code", async () => {
  const p = ok(await priceCart(both(), "online", "110001", base({ productIds: [A.id], minSubtotalPaise: A.price + B.price })));
  assert.ok(p.discountPaise > 0);
  const q = ok(await priceCart(both(), "online", "110001", base({ productIds: [A.id], minSubtotalPaise: A.price + B.price + 1 })));
  assert.equal(q.discountPaise, 0);
});
test("a free-shipping code removes the delivery charge and nothing else", async () => {
  const none = ok(await priceCart([{ key: A.key, qty: 1 }], "online", "110001"));
  if (none.shippingPaise === 0) return; // catalogue price already ships free; nothing to waive
  const p = ok(await priceCart([{ key: A.key, qty: 1 }], "online", "110001", base({ kind: "shipping", value: 0 })));
  assert.equal(p.shippingPaise, 0); assert.equal(p.discountPaise, 0); assert.equal(p.couponCode, "T");
  assert.equal(p.totalPaise, p.subtotalPaise);
  const gated = ok(await priceCart([{ key: A.key, qty: 1 }], "online", "110001", base({ kind: "shipping", value: 0, minSubtotalPaise: p.subtotalPaise + 1 })));
  assert.equal(gated.shippingPaise, none.shippingPaise); assert.equal(gated.couponCode, undefined);
});
test("free shipping is not spent when delivery is already free", async () => {
  const big = ok(await priceCart([{ key: A.key, qty: 20 }], "online", "110001", base({ kind: "shipping", value: 0 })));
  if (big.shippingPaise === 0 && big.subtotalPaise >= 0) assert.equal(big.couponCode, undefined);
});

const row = (o: Partial<CouponRow> = {}): CouponRow => ({ code: "T", kind: "percent", value: 10, min_subtotal_rupees: 0, max_uses: null, used: 0, expires_at: null, active: true, ...o });
const later = new Date(Date.now() + 864e5).toISOString(), earlier = new Date(Date.now() - 864e5).toISOString();
test("old rows (no new fields) behave exactly as before", () => {
  assert.deepEqual(checkCouponRow(row(), 100_000), { code: "T", kind: "percent", value: 10, minSubtotalPaise: 0 });
  assert.deepEqual(checkCouponRow(row({ min_subtotal_rupees: 2000 }), 100_000), { error: "min_not_met", minRupees: 2000 });
  assert.equal("error" in checkCouponRow(row({ max_uses: 1, used: 1 }), 100_000), true);
  assert.equal("error" in checkCouponRow(row({ expires_at: earlier }), 100_000), true);
  assert.equal("error" in checkCouponRow(row({ active: false }), 100_000), true);
});
test("a code does not work before its start date", () => {
  assert.equal("error" in checkCouponRow(row({ starts_at: later }), 100_000), true);
  assert.equal("error" in checkCouponRow(row({ starts_at: earlier }), 100_000), false);
});
test("first-order-only and one-use-per-customer", () => {
  const first = row({ first_order_only: true }), once = row({ once_per_customer: true });
  assert.equal("error" in checkCouponRow(first, 1, new Date(), { ordersByEmail: 0, usesByEmail: 0 }), false);
  assert.equal("error" in checkCouponRow(first, 1, new Date(), { ordersByEmail: 1, usesByEmail: 0 }), true);
  assert.equal("error" in checkCouponRow(once, 1, new Date(), { ordersByEmail: 5, usesByEmail: 0 }), false); // earlier orders are fine, only this code counts
  assert.equal("error" in checkCouponRow(once, 1, new Date(), { ordersByEmail: 5, usesByEmail: 1 }), true);
  assert.equal("error" in checkCouponRow(first, 1), false); // no email known yet: the database checks again at checkout
});
test("row fields turn into coupon rules", () => {
  const c = checkCouponRow(row({ max_discount_rupees: 300, product_ids: ["p1"], collections: ["Candles"] }), 100_000) as Coupon;
  assert.equal(c.maxDiscountPaise, 30_000); assert.deepEqual(c.productIds, ["p1"]); assert.deepEqual(c.collections, ["Candles"]);
  assert.equal(eligibleBase(c, [{ productId: "p1", type: "X", linePaise: 100 }, { productId: "p2", type: "Candles", linePaise: 50 }, { productId: "p3", type: "Y", linePaise: 7 }]), 150);
  assert.equal(eligibleBase(base(), [{ productId: "p3", type: "Y", linePaise: 7 }]), 7);
});
