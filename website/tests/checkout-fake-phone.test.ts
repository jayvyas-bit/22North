import { test } from "node:test";
import assert from "node:assert/strict";
import { CheckoutBody } from "../src/server/checkout-schema";

const base = { items: [{ key: "a", qty: 1 }], method: "cod", idempotencyKey: "123e4567-e89b-42d3-a456-426614174000", email: "a@b.co", name: "Asha Rao", line1: "12 MG Road", city: "Pune", state: "Maharashtra", pincode: "411001" };

test("checkout refuses an obviously made-up mobile number", () => {
  for (const phone of ["9999999999", "9876543210"]) assert.equal(CheckoutBody.safeParse({ ...base, phone }).success, false, phone);
});

test("checkout accepts an ordinary mobile number", () => {
  assert.equal(CheckoutBody.safeParse({ ...base, phone: "9820012345" }).success, true);
});
