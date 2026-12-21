import { test } from "node:test";
import assert from "node:assert/strict";
import { cartReminder } from "../src/server/email-templates";
import { cartReminderTwo } from "../src/server/email-auto";
import { mergeLines } from "../src/server/email-layout";

const s = { url: "https://shop.test" };
const bag = { lines: [
  { name: "Stone Candle", qty: 1, option: "Rose, 150 g", slug: "stone-candle", unitPaise: 95000 },
  { name: "Stone Candle", qty: 1, option: "Sandal, 150 g", slug: "stone-candle", unitPaise: 95000 },
  { name: "Stone Candle", qty: 1, option: "Rose, 150 g", slug: "stone-candle", unitPaise: 95000 },
], freeAtPaise: 300000, earnPaise: 28500, restoreUrl: "https://shop.test/checkout?bag=a%40b.c.tok" };

test("identical rows merge, different options stay apart", () => {
  const m = mergeLines(bag.lines);
  assert.equal(m.length, 2); assert.equal(m[0].qty, 2);
});
test("reminder shows option, line price, subtotal, free-shipping gap, rituals, links and alt text", () => {
  const h = cartReminder(s, bag, "#u").html;
  for (const x of ["Rose, 150 g", "Sandal, 150 g", "₹1,900", "₹2,850", "₹150 more and your bag ships free.", "285 North Rituals", 'href="https://shop.test/products/stone-candle"', 'alt="Stone Candle, Rose, 150 g"', "https://shop.test/checkout?bag=a%40b.c.tok"]) assert.ok(h.includes(x), x);
  assert.ok(!h.includes('alt=""'));
});
test("reminder without extras stays truthful: no price, gap or rituals lines", () => {
  const h = cartReminder(s, { lines: [{ name: "Stone Candle", qty: 1 }] }, "#u").html;
  assert.ok(!h.includes("ships free") && !h.includes("North Rituals once") && !h.includes("Subtotal"));
  assert.ok(h.includes("https://shop.test/checkout"));
});
test("second reminder uses the same rows and the restore link", () => {
  const m = cartReminderTwo(s, bag, "#u", "WELCOME");
  assert.ok(m.html.includes("Rose, 150 g") && m.html.includes(bag.restoreUrl) && m.text.includes(bag.restoreUrl) && m.text.includes("WELCOME"));
});
