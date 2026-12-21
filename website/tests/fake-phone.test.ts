import { test } from "node:test";
import assert from "node:assert/strict";
import { fakePhone } from "../src/site/phone";

test("obviously typed-in numbers are caught", () => {
  for (const p of ["9999999999", "6666666666", "9876543210", "6789012345", "9876598765", "9898998989"]) assert.equal(fakePhone(p), true, p);
});

test("ordinary mobile numbers pass", () => {
  for (const p of ["9820012345", "8123456789", "7002345678", "9845012399", "9000000001", "9812398124", "6204518837"]) assert.equal(fakePhone(p), false, p);
});

test("anything that is not ten digits is left to the normal check", () => {
  for (const p of ["", "12345", "99999999999"]) assert.equal(fakePhone(p), false, p);
});
