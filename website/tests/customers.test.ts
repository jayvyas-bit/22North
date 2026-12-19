import { test } from "node:test";
import assert from "node:assert/strict";
import { buildCustomers, filterCustomers, segmentOf, vipThreshold, cleanTags, type OrderRow } from "../src/server/customers";

const NOW = Date.parse("2026-12-01T00:00:00Z"), d = (n: number) => new Date(NOW - n * 86_400_000).toISOString();
const o = (email: string, days: number, over: Partial<OrderRow> = {}): OrderRow => ({ email, status: "delivered", method: "online", totalPaise: 100_000, createdAt: d(days), ...over });

test("profile fields come from the latest order; spend counts sales only", () => {
  const [c] = buildCustomers([o("A@x.com", 50, { name: "Old", city: "Pune", method: "cod" }), o("a@x.com", 5, { name: "Asha", city: "Goa", phone: "98765 43210", whatsapp: true }), o("a@x.com", 3, { status: "cancelled", totalPaise: 999 }), o("a@x.com", 1, { status: "awaiting_payment" })], { "a@x.com": 2 }, { "a@x.com": { tags: ["gift"], note: "hi" } }, NOW);
  assert.equal(c.email, "a@x.com"); assert.equal(c.name, "Asha"); assert.equal(c.city, "Goa");
  assert.equal(c.orders, 3); assert.equal(c.sales, 2); assert.equal(c.spentPaise, 200_000); assert.equal(c.avgPaise, 100_000);
  assert.equal(c.cod, 1); assert.equal(c.online, 2); assert.equal(c.returns, 2); assert.equal(c.whatsapp, true);
  assert.equal(c.first, d(50)); assert.equal(c.last, d(5)); assert.deepEqual(c.tags, ["gift"]); assert.equal(c.note, "hi");
});
test("segments", () => {
  assert.equal(segmentOf({ sales: 1, spentPaise: 1, last: d(5) }, 0, NOW), "new");
  assert.equal(segmentOf({ sales: 2, spentPaise: 1, last: d(5) }, 0, NOW), "repeat");
  assert.equal(segmentOf({ sales: 2, spentPaise: 1, last: d(120) }, 0, NOW), "at_risk");
  assert.equal(segmentOf({ sales: 1, spentPaise: 1, last: d(120) }, 0, NOW), "new");
  assert.equal(segmentOf({ sales: 3, spentPaise: 1, last: d(120) }, 0, NOW), "vip");
  assert.equal(segmentOf({ sales: 1, spentPaise: 900, last: d(1) }, 800, NOW), "vip");
});
test("vip threshold needs 10 buyers", () => {
  assert.equal(vipThreshold([5, 4, 3]), 0);
  assert.equal(vipThreshold([10, 9, 8, 7, 6, 5, 4, 3, 2, 1]), 10);
});
test("filter by text, phone digits, segment, whatsapp", () => {
  const l = buildCustomers([o("a@x.com", 5, { name: "Asha Rao", phone: "+91 98765 43210", whatsapp: true }), o("b@x.com", 2, { name: "Bhav" }), o("b@x.com", 3), o("b@x.com", 4)], {}, {}, NOW);
  assert.equal(filterCustomers(l, { q: "asha" }).length, 1);
  assert.equal(filterCustomers(l, { q: "98765 43210" }).length, 1);
  assert.equal(filterCustomers(l, { segment: "vip" }).map((c) => c.email).join(), "b@x.com");
  assert.equal(filterCustomers(l, { whatsappOnly: true }).length, 1);
});
test("tags are trimmed, unique, capped", () => {
  assert.deepEqual(cleanTags([" vip ", "vip", "", "a  b"]), ["vip", "a b"]);
});
