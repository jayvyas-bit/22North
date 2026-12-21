import { test } from "node:test";
import assert from "node:assert/strict";
import { REASONS, REASON_CODES, reasonLine } from "../src/server/cancel-reasons";
import { orderCancelled, orderRefunded } from "../src/server/email-templates";

const site = { url: "https://22north.in" } as never;
const order = (method: "cod" | "online") => ({ id: "22N-7F09BF27", email: "a@b.c", trackingRef: null, name: "Priya Shah", method, totalPaise: 56900, subtotalPaise: 52900, shippingPaise: 0, codFeePaise: 0, lines: [{ name: "Cedar Dhoop", qty: 1, unitPaise: 52900 }] }) as never;

test("every reason has a customer sentence and none mentions fraud or risk", () => {
  for (const c of REASON_CODES) { assert.ok(REASONS[c].line.length > 10); assert.doesNotMatch(REASONS[c].line + REASONS[c].label, /fraud|risk|suspicious|blocked/i); }
  assert.equal(reasonLine(undefined), ""); assert.equal(reasonLine(null), "");
});
test("cancelled email: the reason sentence appears when given, and nothing is invented when it is not", () => {
  const withR = orderCancelled(site, order("cod"), "stock"), without = orderCancelled(site, order("cod"));
  assert.ok(withR.html.includes(REASONS.stock.line) && withR.text.includes(REASONS.stock.line));
  for (const c of REASON_CODES) assert.ok(!without.html.includes(REASONS[c].line) && !without.text.includes(REASONS[c].line));
});
test("cancelled email states the money exactly for both payment methods", () => {
  assert.match(orderCancelled(site, order("cod")).text, /not been charged/);
  assert.match(orderCancelled(site, order("online")).text, /₹569 returns to you/);
});
test("refund email carries the reason too", () => {
  assert.ok(orderRefunded(site, order("online"), "pincode").html.includes(REASONS.pincode.line));
  assert.ok(!orderRefunded(site, order("online")).html.includes(REASONS.pincode.line));
});
