import test from "node:test";
import assert from "node:assert/strict";
import { ApiCache, type ApiResult } from "../src/app/admin/api-cache";

const ok = (n: number): ApiResult => ({ ok: true, status: 200, data: { n } });

test("a read stores its answer when no save happened meanwhile", () => {
  const c = new ApiCache(), b = c.begin();
  assert.equal(c.put("/stock", ok(1), b), true);
  assert.deepEqual(c.get("/stock")?.res.data, { n: 1 });
});

test("a read that began before a save cannot refill the emptied cache (the 'stock changed' bug)", () => {
  const c = new ApiCache();
  const began = c.begin();            // background refresh starts: it will see stock 0
  c.clear();                          // admin saves stock 0 -> 1, cache emptied
  assert.equal(c.put("/stock", ok(0), began), false); // the old answer arrives late
  assert.equal(c.has("/stock"), false);
  assert.equal(c.current(began), false);
});

test("reads that begin after the save are cached normally", () => {
  const c = new ApiCache(); c.clear();
  assert.equal(c.put("/stock", ok(1), c.begin()), true);
});

test("failed reads are never cached", () => {
  const c = new ApiCache();
  assert.equal(c.put("/stock", { ok: false, status: 500, data: {} }, c.begin()), false);
  assert.equal(c.has("/stock"), false);
});
