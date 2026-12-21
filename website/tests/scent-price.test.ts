import test from "node:test";
import assert from "node:assert/strict";
import { priceFor, priceRange } from "../src/site/product-data";
import { ProductData } from "../src/site/product-schema";

test("a fragrance without its own price uses the product price", () => {
  const d = { price: 500, scents: [0, 2], scentPrices: { 2: 650 } };
  assert.equal(priceFor(d, 0), 500);
  assert.equal(priceFor(d, 2), 650);
  assert.deepEqual(priceRange(d), { from: 500, to: 650, varies: true });
  assert.equal(priceRange({ price: 500, scents: [0] }).varies, false);
});

test("scentPrices must belong to listed fragrances and be whole rupees", () => {
  const base = { name: "x" } as Record<string, unknown>;
  const r1 = ProductData.safeParse({ ...base, scents: [0, 1], scentPrices: { 3: 100 } });
  assert.equal(r1.success, false);
  const r2 = ProductData.safeParse({ ...base, scents: [0, 1], scentPrices: { 1: 10.5 } });
  assert.equal(r2.success, false);
});
