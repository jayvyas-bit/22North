import test from "node:test";
import assert from "node:assert/strict";
import { starsEarnedPaise } from "../src/site/stars-rule";

test("5% of goods paid, whole rupees, never negative", () => {
  assert.equal(starsEarnedPaise(100000), 5000);          // ₹1000 → 50 stars
  assert.equal(starsEarnedPaise(100000, 20000), 4000);   // after a ₹200 discount
  assert.equal(starsEarnedPaise(990), 0);                // under ₹20 earns nothing
  assert.equal(starsEarnedPaise(1000, 5000), 0);
});
