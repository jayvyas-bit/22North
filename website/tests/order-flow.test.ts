// Order status moves, refund room, shipment claims, low-stock line, request reading and timeouts.
import test from "node:test";
import assert from "node:assert/strict";
import { canMove, refundRoom, makeClaim, isClaim, claimStale, hasAwb, CLAIM_TTL_MS, lowStockAt, stockLevel } from "../src/server/order-flow";
import { readJson } from "../src/server/admin-input";
import { fetchT, ExternalError, isUnknown } from "../src/server/http";

test("status moves: forward ok, reopening cancelled or refunded is not", () => {
  assert.ok(canMove("paid", "packed")); assert.ok(canMove("packed", "shipped")); assert.ok(canMove("shipped", "delivered"));
  assert.ok(canMove("paid", "paid"));
  for (const to of ["paid", "packed", "shipped", "delivered", "placed"]) { assert.equal(canMove("cancelled", to), false); assert.equal(canMove("refunded", to), false); }
  assert.ok(canMove("cancelled", "refunded"));
  assert.equal(canMove("delivered", "cancelled"), false);
  assert.equal(canMove("nonsense", "paid"), false);
});

test("refund room never goes negative", () => {
  assert.equal(refundRoom(100000, 25000), 75000);
  assert.equal(refundRoom(100000, 100000), 0);
  assert.equal(refundRoom(100000, 150000), 0);
});

test("shipment claims", () => {
  const c = makeClaim(1000, "abc");
  assert.equal(c, "pending:1000:abc");
  assert.ok(isClaim(c)); assert.equal(isClaim("1234567"), false); assert.equal(isClaim(null), false);
  assert.equal(hasAwb(c), false); assert.ok(hasAwb("1234567")); assert.equal(hasAwb(""), false);
  assert.equal(claimStale(c, 1000 + CLAIM_TTL_MS), false);
  assert.ok(claimStale(c, 1001 + CLAIM_TTL_MS));
  assert.ok(claimStale("pending:oops"));
});

test("low stock line", () => {
  assert.equal(lowStockAt(undefined), 5); assert.equal(lowStockAt("8"), 8); assert.equal(lowStockAt("0"), 5); assert.equal(lowStockAt("abc"), 5); assert.equal(lowStockAt("99999"), 5);
  assert.equal(stockLevel(null, 5), "untracked"); assert.equal(stockLevel(0, 5), "out"); assert.equal(stockLevel(5, 5), "low"); assert.equal(stockLevel(6, 5), "ok");
});

test("readJson rejects empty, invalid and oversized bodies", async () => {
  const mk = (b: string) => new Request("http://x/", { method: "POST", body: b });
  assert.deepEqual(await readJson(mk('{"a":1}'), 100), { a: 1 });
  assert.equal(await readJson(mk(""), 100), null);
  assert.equal(await readJson(mk("{bad"), 100), null);
  assert.equal(await readJson(mk(JSON.stringify({ a: "x".repeat(500) })), 100), null);
});

test("fetchT turns a timeout into an 'unknown' error", async () => {
  const real = globalThis.fetch;
  globalThis.fetch = ((_u: unknown, init?: RequestInit) => new Promise((_, rej) => { init?.signal?.addEventListener("abort", () => rej(Object.assign(new Error("aborted"), { name: "AbortError" }))); })) as typeof fetch;
  const keep = setTimeout(() => {}, 1000); // AbortSignal.timeout does not hold the process open
  try {
    await assert.rejects(() => fetchT("http://x/", {}, 20, "Razorpay"), (e: unknown) => e instanceof ExternalError && isUnknown(e));
  } finally { globalThis.fetch = real; clearTimeout(keep); }
});
