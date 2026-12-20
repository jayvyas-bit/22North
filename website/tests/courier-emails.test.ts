import { test } from "node:test";
import assert from "node:assert/strict";
import { orderOutForDelivery, deliveryProblem } from "../src/server/email-templates";

const s = { url: "https://shop.test" };
const o = { id: "22N-ABCD1234", method: "cod" as const, email: "a@b.c", name: "Asha Rao", city: "Pune", pincode: "411001", trackingRef: "AWB1", totalPaise: 195000, subtotalPaise: 190000, discountPaise: 0, codFeePaise: 5000, lines: [{ name: "Stone Candle", qty: 1 }] } as any;

test("out for delivery: asks COD customer to be ready with the amount, links tracking", () => {
  const m = orderOutForDelivery(s, o);
  assert.match(m.subject, /arrives today/); assert.ok(m.html.includes("₹1,950") && m.html.includes("track?id=22N-ABCD1234")); assert.ok(m.html.includes("Pay at the door"));
  assert.ok(!orderOutForDelivery(s, { ...o, method: "online" }).html.includes("Pay at the door"));
});
test("delivery problem: says what helps, shows the reason safely escaped", () => {
  const m = deliveryProblem(s, o, "<b>Not home</b>");
  assert.ok(m.html.includes("&lt;b&gt;Not home") && !m.html.includes("<b>Not home")); assert.ok(m.html.includes("keep your phone on")); assert.ok(deliveryProblem(s, o).html.includes("could not hand it over."));
});
