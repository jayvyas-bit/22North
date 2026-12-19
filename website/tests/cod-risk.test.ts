import test from "node:test";
import assert from "node:assert/strict";
import { codDecision, cleanRules, classifyCourier, DEFAULT_RULES } from "../src/server/cod-risk-rules";

const o = { phone: "98765 43210", email: "A@x.com", pincode: "560001", totalPaise: 100000, rtoCount: 0 };
test("no rules: COD allowed", () => assert.deepEqual(codDecision(DEFAULT_RULES, o), { ok: true }));
test("blocklist by phone (formatting ignored) and email", () => {
  const r = cleanRules({ blockPhones: ["+91 98765-43210"], blockEmails: [" a@X.com "] });
  assert.deepEqual(codDecision({ ...r, blockEmails: [] }, o), { ok: false, reason: "blocked_customer" });
  assert.deepEqual(codDecision({ ...r, blockPhones: [] }, o), { ok: false, reason: "blocked_customer" });
  assert.deepEqual(codDecision(r, { ...o, phone: "9000000000", email: "b@x.com" }), { ok: true });
});
test("blocked pincode", () => assert.deepEqual(codDecision(cleanRules({ blockPincodes: ["560001"] }), o), { ok: false, reason: "blocked_pincode" }));
test("auto block after N returns, only when switched on", () => {
  const on = cleanRules({ autoBlockOn: true, autoBlockAfter: 2 });
  assert.deepEqual(codDecision(on, { ...o, rtoCount: 1 }), { ok: true });
  assert.deepEqual(codDecision(on, { ...o, rtoCount: 2 }), { ok: false, reason: "too_many_returns" });
  assert.deepEqual(codDecision({ ...on, autoBlockOn: false }, { ...o, rtoCount: 5 }), { ok: true });
});
test("value cap: 0 means none, equal to cap is fine", () => {
  assert.deepEqual(codDecision(cleanRules({ maxRupees: 1000 }), o), { ok: true });
  assert.deepEqual(codDecision(cleanRules({ maxRupees: 999 }), o), { ok: false, reason: "over_cap" });
  assert.deepEqual(codDecision(cleanRules({ maxRupees: 0 }), { ...o, totalPaise: 9e8 }), { ok: true });
});
test("cleanRules drops junk and bounds numbers", () => {
  const r = cleanRules({ blockPhones: ["123", "9876543210", "9876543210"], blockPincodes: ["abc", "560 001"], autoBlockAfter: 999, maxRupees: -5, blockEmails: ["nope"] });
  assert.deepEqual(r.blockPhones, ["9876543210"]); assert.deepEqual(r.blockPincodes, ["560001"]); assert.deepEqual(r.blockEmails, []);
  assert.equal(r.autoBlockAfter, 20); assert.equal(r.maxRupees, 0);
  assert.deepEqual(cleanRules(null), DEFAULT_RULES);
});
test("courier statuses", () => {
  assert.equal(classifyCourier("UD", "Pending", "Consignee unavailable")?.kind, "ndr");
  assert.equal(classifyCourier("UD", "In Transit"), null);
  assert.equal(classifyCourier("UD", "Dispatched", "Out for delivery"), null);
  assert.equal(classifyCourier("RT", "In Transit")?.kind, "rto_initiated");
  assert.equal(classifyCourier("DL", "RTO")?.kind, "rto_delivered");
  assert.equal(classifyCourier("DL", "Delivered"), null);
});
