// Live delivery charge: the cheapest courier that can deliver, rounded up to the rupee; anything odd means "use the zone price".
import test from "node:test";
import assert from "node:assert/strict";
import { cheapestPaise } from "../src/server/live-shipping";
import type { Quote } from "../src/server/couriers/model";

const q = (courier: "delhivery" | "shadowfax", over: Partial<Quote> = {}): Quote => ({ courier, ok: true, serviceable: true, costPaise: 6598, ...over });

test("the cheapest courier wins and the price rounds up to a whole rupee", () => {
  assert.equal(cheapestPaise([q("delhivery", { costPaise: 6598 }), q("shadowfax", { costPaise: 5910 })]), 6000); // 59.10 -> 60
  assert.equal(cheapestPaise([q("delhivery", { costPaise: 6598 })]), 6600); // 65.98 -> 66
  assert.equal(cheapestPaise([q("delhivery", { costPaise: 6600 })]), 6600); // already whole
});

test("couriers that cannot deliver or gave no price are ignored", () => {
  assert.equal(cheapestPaise([q("delhivery", { serviceable: false }), q("shadowfax", { costPaise: 7000 })]), 7000);
  assert.equal(cheapestPaise([q("delhivery", { ok: false }), q("shadowfax", { costPaise: undefined })]), null);
  assert.equal(cheapestPaise([]), null);
});

test("a zero or absurd price falls back to the zone price", () => {
  assert.equal(cheapestPaise([q("delhivery", { costPaise: 0 })]), null);
  assert.equal(cheapestPaise([q("delhivery", { costPaise: 250_000 })]), null); // over Rs 2,000
});

import { cheapest } from "../src/server/live-shipping";
test("cheapest names the courier and keeps the days", () => {
  const c = cheapest([
    { courier: "delhivery", ok: true, serviceable: true, costPaise: 11318, etaDays: 4 },
    { courier: "shadowfax", ok: true, serviceable: true, costPaise: 9950 },
  ]);
  assert.deepEqual(c, { paise: 10000, courier: "shadowfax" });
  assert.equal(cheapest([{ courier: "delhivery", ok: true, serviceable: true, costPaise: 11318, etaDays: 4 }])?.etaDays, 4);
});
