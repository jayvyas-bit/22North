import { test } from "node:test";
import assert from "node:assert/strict";
import { prepaidDiscountPaise } from "../src/site/prepaid";
import { DEFAULT_SETTINGS, ShopSettingsSchema, withCostDefaults } from "../src/site/shop-settings";
import { firstOrderCapHit, codDecision, DEFAULT_RULES } from "../src/server/cod-risk-rules";
import { checkAddress, sameAddressElsewhere, zoneDigits } from "../src/server/address-check";
import { buildOrderCost } from "../src/server/order-cost";
import { REPLIES, fillReply } from "../src/app/admin/reply-templates";
import type { FinOrder } from "../src/server/gst";

const P = (kind: "off" | "flat" | "percent", v: number, cap = 0) => ({ prepaidKind: kind, prepaidValue: v, prepaidCapRupees: cap });

test("prepaid saving: off, flat, percent, cap, never above the goods", () => {
  assert.equal(prepaidDiscountPaise(P("off", 50), 100000), 0);
  assert.equal(prepaidDiscountPaise(P("flat", 50), 100000), 5000);
  assert.equal(prepaidDiscountPaise(P("flat", 5000), 100000), 100000);
  assert.equal(prepaidDiscountPaise(P("percent", 5), 99999), 4999); // rounds down to whole paise
  assert.equal(prepaidDiscountPaise(P("percent", 10, 100), 500000), 10000); // capped at Rs 100
  assert.equal(prepaidDiscountPaise(P("percent", 5), 0), 0);
  assert.ok(Number.isInteger(prepaidDiscountPaise(P("percent", 7), 12345)));
});

test("settings: older rows still load, new fields validate, first-order COD cap defaults to 1000, prepaid discount is off", () => {
  const { fragrances: _f, collections: _c, codFirstMaxRupees: _a, prepaidKind: _b, prepaidValue: _d, prepaidCapRupees: _e, gatewayFeePct: _g, courierCostRupees: _h, ...legacy } = DEFAULT_SETTINGS;
  assert.equal(ShopSettingsSchema.safeParse(legacy).success, true);
  const f = withCostDefaults({} as Partial<typeof DEFAULT_SETTINGS>);
  assert.equal(f.codFirstMaxRupees, 1000); assert.equal(f.prepaidKind, "off");
  assert.equal(ShopSettingsSchema.safeParse({ ...legacy, prepaidKind: "percent", prepaidValue: 31 }).success, false);
  assert.equal(ShopSettingsSchema.safeParse({ ...legacy, prepaidKind: "percent", prepaidValue: 5, prepaidCapRupees: 100, codFirstMaxRupees: 1500 }).success, true);
  assert.equal(ShopSettingsSchema.safeParse({ ...legacy, gatewayFeePct: 20 }).success, false);
});

test("first-order COD limit: only for customers with nothing delivered yet", () => {
  assert.equal(firstOrderCapHit(0, false, 999999), false); // off
  assert.equal(firstOrderCapHit(1500, false, 150001), true);
  assert.equal(firstOrderCapHit(1500, false, 150000), false); // exactly at the limit is fine
  assert.equal(firstOrderCapHit(1500, true, 999999), false); // a returning customer
  assert.deepEqual(codDecision(DEFAULT_RULES, { phone: "9876543210", email: "a@b.co", pincode: "400001", totalPaise: 1, rtoCount: 0 }), { ok: true });
});

test("address check: pincode, phone, placeholder text, state sanity", () => {
  const good = { name: "Asha Mehta", phone: "+91 98765 43211", line1: "12 Rose Villa, Hill Road", city: "Mumbai", state: "Maharashtra", pincode: "400050" };
  assert.deepEqual(checkAddress(good), []);
  assert.ok(checkAddress({ ...good, pincode: "4000" }).some((w) => w.code === "pin_format"));
  assert.ok(checkAddress({ ...good, pincode: "000123" }).some((w) => w.code === "pin_first"));
  assert.ok(checkAddress({ ...good, pincode: "110001" }).some((w) => w.code === "pin_state")); // a Delhi pincode for Maharashtra
  assert.equal(checkAddress({ ...good, state: "Delhi", pincode: "110001" }).length, 0);
  assert.ok(checkAddress({ ...good, phone: "12345" }).some((w) => w.code === "phone" && w.level === "stop"));
  assert.ok(checkAddress({ ...good, phone: "5876543210" }).some((w) => w.code === "phone"));
  assert.ok(checkAddress({ ...good, phone: "9999999999" }).some((w) => w.code === "phone_fake"));
  assert.ok(checkAddress({ ...good, line1: "12345" }).some((w) => w.code === "line_digits"));
  assert.ok(checkAddress({ ...good, line1: "test" }).some((w) => w.code === "placeholder"));
  assert.ok(checkAddress({ ...good, line1: "" }).some((w) => w.code === "line_empty"));
  assert.ok(checkAddress({ ...good, line1: "Hill Road" }).some((w) => w.code === "no_number"));
  assert.equal(zoneDigits("Tamil Nadu"), "6"); assert.equal(zoneDigits("Nowhere"), null);
  assert.equal(checkAddress({ ...good, state: "Puducherry", pincode: "533464" }).some((w) => w.code === "pin_state"), false);
});

test("address check: same address or phone on other orders", () => {
  const a = { phone: "9876543211", line1: "12 Rose Villa", pincode: "400050" };
  const w = sameAddressElsewhere(a, [{ id: "22N-1", phone: "9000000001", line1: "12, rose villa", pincode: "400050" }, { id: "22N-2", phone: "9876543211", line1: "9 Other St", pincode: "110001" }, { id: "22N-3", phone: "9876543211", line1: "12 Rose Villa", pincode: "400050" }]);
  assert.deepEqual(w.map((x) => x.code).sort(), ["dup_addr", "dup_phone"]);
});

const ord = (o: Partial<FinOrder>): FinOrder => ({ id: "x", status: "delivered", method: "online", email: "", state: "", createdAt: "", totalPaise: 100000, subtotalPaise: 100000, shippingPaise: 0, codFeePaise: 0, discountPaise: 0, refundedPaise: 0, invoiceNo: null, codConfirmed: true, codRemitted: false, paymentRef: null, lines: [], ...o });
test("order cost: fee, courier estimate vs actual, returned parcels", () => {
  const o = { feePct: 2.36, courierPaise: 7000 };
  const all = [ord({ id: "a" }), ord({ id: "b", shippingPaise: 7900, totalPaise: 107900 }), ord({ id: "c", method: "cod", codFeePaise: 4000, totalPaise: 104000 }), ord({ id: "d", method: "cod", status: "shipped" })];
  const extra = new Map([["b", { shipCostPaise: 6000 }], ["d", { issue: "rto_delivered" }]]);
  const r = buildOrderCost(all, extra, o);
  assert.equal(r.orders, 3); assert.equal(r.online, 2); assert.equal(r.cod, 1);
  assert.equal(r.gatewayFeePaise, Math.round(100000 * 0.0236) + Math.round(107900 * 0.0236));
  assert.equal(r.courierPaise, 7000 + 6000 + 7000); assert.equal(r.courierActualOrders, 1);
  assert.equal(r.shippingChargedPaise, 7900 + 4000);
  assert.equal(r.rtoCount, 1); assert.equal(r.rtoLossPaise, 14000); // out and back
  assert.equal(r.netShippingPaise, 20000 - 11900);
  assert.ok(Number.isInteger(r.perOrderPaise));
  assert.equal(buildOrderCost([], new Map(), o).perOrderPaise, 0);
});

test("reply templates: placeholders are filled and none is left raw", () => {
  const m = { name: "Asha Mehta", message: "where is 22n-7f3a9c21 ?" };
  for (const t of REPLIES) { const out = fillReply(t.body, m); assert.ok(!/[{}]/.test(out), t.key); assert.ok(out.startsWith("Hi Asha,")); }
  assert.ok(fillReply(REPLIES[0].body, m).includes("(22N-7F3A9C21)"));
  assert.ok(!fillReply(REPLIES[0].body, { name: "", message: "hi" }).includes("("));
});
