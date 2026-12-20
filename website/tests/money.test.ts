// Money paths: pricing, discounts, shipping, COD, refunds, invoice numbers. Run with `npm test`.
import test, { before } from "node:test";
import assert from "node:assert/strict";
import { priceCart, COD_FEE_PAISE, FREE_SHIPPING_PAISE } from "../src/server/pricing";
import { discountPaise } from "../src/server/coupons";
import { orders } from "../src/server/orders";
import { hsnFor } from "../src/server/hsn";
import { getCatalog } from "../src/server/catalog";

// A real, buyable line from the catalogue: first product, first of its scents (or 0 when it has none).
let KEY = "", item = { key: "", qty: 1 };
before(async () => { const first = (await getCatalog())[0]; KEY = `${first.id}-${first.scents[0] ?? 0}-0`; item = { key: KEY, qty: 1 }; });
const ok = <T>(x: T | { error: string }): T => { assert.ok(!("error" in (x as any)), JSON.stringify(x)); return x as T; };

test("prices come from the server catalogue, never the browser", async () => {
  const p = ok(await priceCart([item], "online", "110001"));
  assert.ok(p.subtotalPaise > 0 && p.subtotalPaise % 100 === 0);
  assert.equal(p.totalPaise, p.subtotalPaise + p.shippingPaise);
});
test("unknown items, bad quantities and empty carts are rejected", async () => {
  assert.deepEqual(await priceCart([{ key: "p999-0-0", qty: 1 }], "online"), { error: "unknown_item" });
  assert.deepEqual(await priceCart([{ ...item, qty: 21 }], "online"), { error: "bad_quantity" });
  assert.deepEqual(await priceCart([], "online"), { error: "empty_cart" });
});
test("cash on delivery adds the fee, online does not", async () => {
  const on = ok(await priceCart([item], "online", "110001")), cod = ok(await priceCart([item], "cod", "110001"));
  assert.equal(cod.codFeePaise, COD_FEE_PAISE); assert.equal(on.codFeePaise, 0);
  assert.equal(cod.totalPaise - on.totalPaise, COD_FEE_PAISE);
});
test("free delivery at the threshold, judged before any discount", async () => {
  const big = ok(await priceCart([{ key: KEY, qty: 10 }], "online", "110001"));
  assert.ok(big.subtotalPaise >= FREE_SHIPPING_PAISE); assert.equal(big.shippingPaise, 0);
  const withCode = ok(await priceCart([{ key: KEY, qty: 10 }], "online", "110001", { code: "X", kind: "percent", value: 90, minSubtotalPaise: 0 }));
  assert.equal(withCode.shippingPaise, 0);
});
test("discounts never exceed the basket and respect the minimum", () => {
  assert.equal(discountPaise({ code: "A", kind: "percent", value: 10, minSubtotalPaise: 0 }, 100_000), 10_000);
  assert.equal(discountPaise({ code: "A", kind: "flat", value: 5000, minSubtotalPaise: 0 }, 100_000), 100_000);
  assert.equal(discountPaise({ code: "A", kind: "flat", value: 100, minSubtotalPaise: 200_000 }, 100_000), 0);
});

const input = { method: "cod" as const, email: "a@b.in", phone: "9876543210", name: "A", line1: "1 St", line2: "", city: "Delhi", state: "Delhi", pincode: "110001" };
test("an order is created once per idempotency key", async () => {
  const priced = ok(await priceCart([item], "cod", "110001"));
  const k = crypto.randomUUID();
  const a = await orders.create(k, { status: "placed", input, priced }), b = await orders.create(k, { status: "placed", input, priced });
  assert.ok("id" in a && "id" in b); assert.equal((a as any).replay, false); assert.equal((b as any).replay, true); assert.equal((a as any).id, (b as any).id);
});
test("hasKey is false until an order exists for the key, so a double click is not counted as a new COD order", async () => {
  const priced = ok(await priceCart([item], "cod", "110001"));
  const k = crypto.randomUUID();
  assert.equal(await orders.hasKey(k), false);
  await orders.create(k, { status: "placed", input, priced });
  assert.equal(await orders.hasKey(k), true);
});
test("a payment event is applied once; a repeat is ignored", async () => {
  const priced = ok(await priceCart([item], "online", "110001"));
  const c: any = await orders.create(crypto.randomUUID(), { status: "awaiting_payment", input: { ...input, method: "online" }, priced });
  assert.equal(await orders.markPaid("evt_1", "payment.captured", c.id, "pay_1"), "paid");
  assert.equal(await orders.markPaid("evt_1", "payment.captured", c.id, "pay_1"), "duplicate");
  assert.equal(await orders.markPaid("evt_2", "payment.captured", c.id, "pay_1"), "already_paid");
  assert.equal(await orders.markPaid("evt_3", "payment.captured", "22N-00000000", "pay_1"), "unknown_order");
  assert.equal((await orders.get(c.id))!.status, "paid");
});
test("refunds add up and are tracked per order", async () => {
  const priced = ok(await priceCart([item], "online", "110001"));
  const c: any = await orders.create(crypto.randomUUID(), { status: "awaiting_payment", input: { ...input, method: "online" }, priced });
  await orders.addRefunded(c.id, 1000); await orders.addRefunded(c.id, 500);
  assert.equal(await orders.refunded(c.id), 1500);
});
test("invoice numbers are sequential and stable", async () => {
  const priced = ok(await priceCart([item], "cod", "110001"));
  const a: any = await orders.create(crypto.randomUUID(), { status: "placed", input, priced }), b: any = await orders.create(crypto.randomUUID(), { status: "placed", input, priced });
  const na = await orders.invoiceNo(a.id), nb = await orders.invoiceNo(b.id);
  assert.match(na!, /^22N\/\d\d-\d\d\/\d{4}$/); assert.notEqual(na, nb);
  assert.equal(await orders.invoiceNo(a.id), na);
  assert.equal(await orders.invoiceNo("22N-00000000"), null);
});
test("the address can be replaced", async () => {
  const priced = ok(await priceCart([item], "cod", "110001"));
  const c: any = await orders.create(crypto.randomUUID(), { status: "placed", input, priced });
  assert.ok(await orders.setAddress(c.id, { ...input, line2: "", line1: "9 New Rd", pincode: "400001" }));
  assert.equal((await orders.address(c.id))!.pincode, "400001");
});
test("HSN codes", () => { assert.equal(hsnFor("Stone Candle"), "3406"); assert.equal(hsnFor("Temple Dhoop"), "3307"); assert.equal(hsnFor("Clay Vessel"), "6913"); });

test("a gift card takes off its balance, never more than the basket", () => {
  assert.equal(discountPaise({ code: "GC-AAAA-BBBB", kind: "gift", value: 50_000, minSubtotalPaise: 0 }, 100_000), 50_000);
  assert.equal(discountPaise({ code: "GC-AAAA-BBBB", kind: "gift", value: 500_000, minSubtotalPaise: 0 }, 100_000), 100_000);
});

test("bundle saving: 5% off one unit of a paired add-on, never alone, replaced by a code", async () => {
  const candle = { key: "p1-1-0", qty: 1 }, dhoop = { key: "p3-0-0", qty: 2, bundle: true };
  const both = ok(await priceCart([candle, dhoop], "online", "110001"));
  const unit = both.lines.find((l) => l.key === "p3-0-0")!.unitPaise;
  assert.equal(both.discountPaise, Math.floor(unit / 2000) * 100); // one unit only, whole rupees
  assert.equal(both.totalPaise, both.subtotalPaise - both.discountPaise + both.shippingPaise);
  assert.equal(ok(await priceCart([candle, { ...dhoop, bundle: false }], "online", "110001")).discountPaise, 0); // not flagged
  assert.equal(ok(await priceCart([dhoop], "online", "110001")).discountPaise, 0); // nothing to pair with
  assert.equal(ok(await priceCart([candle, { key: "p1-1-0", qty: 1, bundle: true }], "online", "110001")).discountPaise, 0); // a candle does not pair with a candle
});

test("a refund can never go above what was paid, and a failed one can be released", async () => {
  const priced = ok(await priceCart([item], "online", "110001"));
  const c: any = await orders.create(crypto.randomUUID(), { status: "awaiting_payment", input: { ...input, method: "online" }, priced });
  assert.equal(await orders.addRefunded(c.id, priced.totalPaise + 1), null);
  assert.equal(await orders.addRefunded(c.id, priced.totalPaise), priced.totalPaise);
  assert.equal(await orders.addRefunded(c.id, 1), null);
  assert.equal(await orders.addRefunded(c.id, -priced.totalPaise), 0);
});
test("a paid order can be cancelled once; a shipped one cannot", async () => {
  const priced = ok(await priceCart([item], "online", "110001"));
  const c: any = await orders.create(crypto.randomUUID(), { status: "awaiting_payment", input: { ...input, method: "online" }, priced });
  await orders.markPaid("evt_c1", "payment.captured", c.id, "pay_c");
  assert.equal(await orders.cancel(c.id), true);
  assert.equal(await orders.cancel(c.id), false);
  const d: any = await orders.create(crypto.randomUUID(), { status: "placed", input, priced });
  await orders.update(d.id, { status: "shipped" });
  assert.equal(await orders.cancel(d.id), false);
});
test("a payment that arrives after the order was cancelled is still recorded", async () => {
  const priced = ok(await priceCart([item], "online", "110001"));
  const c: any = await orders.create(crypto.randomUUID(), { status: "awaiting_payment", input: { ...input, method: "online" }, priced });
  await orders.cancel(c.id);
  assert.equal(await orders.markPaid("evt_late", "payment.captured", c.id, "pay_late"), "late_paid");
});
