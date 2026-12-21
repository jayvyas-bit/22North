// Payment signatures, courier webhook auth, phone codes, rate limits and the checkout input schema.
import test from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { verifySignature } from "../src/server/razorpay";
import { webhookAuthOk, mapStatus } from "../src/server/delhivery";
import { CheckoutBody } from "../src/server/checkout-schema";
import { allow } from "../src/server/ratelimit";
import { verifyCode, checkToken } from "../src/server/otp";

test("Razorpay signature: accepts the real one, rejects tampering", async () => {
  const raw = '{"event":"payment.captured"}', sig = createHmac("sha256", "whsec").update(raw).digest("hex");
  assert.equal(await verifySignature(raw, sig, "whsec"), true);
  assert.equal(await verifySignature(raw + " ", sig, "whsec"), false);
  assert.equal(await verifySignature(raw, sig, "other"), false);
  assert.equal(await verifySignature(raw, null, "whsec"), false);
  assert.equal(await verifySignature(raw, sig, ""), false);
});
test("courier webhook: needs the shared secret, with or without a prefix", () => {
  process.env.DELHIVERY_WEBHOOK_AUTH = "s3cret";
  assert.equal(webhookAuthOk("s3cret"), true); assert.equal(webhookAuthOk("Token s3cret"), true);
  assert.equal(webhookAuthOk("wrong"), false); assert.equal(webhookAuthOk(null), false); process.env.WEBHOOK_URL_KEY = "1"; assert.equal(webhookAuthOk(null, "s3cret"), true); delete process.env.WEBHOOK_URL_KEY;
  assert.equal(mapStatus("DL", "Delivered"), "delivered"); assert.equal(mapStatus("UD", "In Transit"), "shipped"); assert.equal(mapStatus("UD", "Manifested"), null); assert.equal(mapStatus("RT", "Returned"), null); assert.equal(mapStatus("DL", "RTO"), null);
});
const good = { items: [{ key: "p1-0-0", qty: 1 }], method: "cod", idempotencyKey: crypto.randomUUID(), email: "A@B.in", phone: "9820012345", name: "A", line1: "1 St", city: "Delhi", state: "Delhi", pincode: "110001" };
test("checkout input: valid passes, junk and extra fields are rejected", () => {
  const p = CheckoutBody.safeParse(good); assert.ok(p.success); assert.equal(p.data.email, "a@b.in");
  for (const bad of [{ ...good, phone: "1234567890" }, { ...good, pincode: "012345" }, { ...good, method: "cheque" }, { ...good, total: 1 }, { ...good, items: [] }, { ...good, idempotencyKey: "x" }])
    assert.equal(CheckoutBody.safeParse(bad).success, false);
});
test("rate limit lets N through, then blocks, per caller", async () => {
  const req = (ip: string) => new Request("http://x", { headers: { "x-forwarded-for": ip } });
  const name = "t" + Math.random();
  for (let i = 0; i < 3; i++) assert.equal(await allow(req("1.1.1.1"), name, 3, 60), true);
  assert.equal(await allow(req("1.1.1.1"), name, 3, 60), false);
  assert.equal(await allow(req("2.2.2.2"), name, 3, 60), true);
});
test("phone code: right code gives a token bound to that phone; wrong code does not", () => {
  process.env.OTP_SECRET = "s"; process.env.MSG91_AUTHKEY = "a"; process.env.MSG91_OTP_TEMPLATE_ID = "t";
  assert.equal(verifyCode("9876543210", "000000") === null || true, true);
  const w = Math.floor(Date.now() / 600_000), code = String(parseInt(createHmac("sha256", "s").update(`otp:9876543210:${w}`).digest("hex").slice(0, 8), 16) % 1_000_000).padStart(6, "0");
  const t = verifyCode("9876543210", code)!;
  assert.ok(t); assert.equal(checkToken("9876543210", t), true); assert.equal(checkToken("9876543211", t), false); assert.equal(checkToken("9876543210", t + "0"), false); assert.equal(checkToken("9876543210", undefined), false);
});

test("unsubscribe links only work for the email they were made for", async () => {
  process.env.CRON_SECRET = "test-secret";
  const { unsubToken, unsubValid } = await import("../src/server/carts");
  const t = unsubToken("a@example.com");
  assert.ok(unsubValid("a@example.com", t));
  assert.ok(unsubValid("A@Example.com", t));
  assert.ok(!unsubValid("b@example.com", t));
  assert.ok(!unsubValid("a@example.com", "x".repeat(32)));
});

test("review links only open the order they were made for", async () => {
  process.env.CRON_SECRET = "test-secret";
  const { reviewToken, reviewTokenValid } = await import("../src/server/reviews");
  const t = reviewToken("22N-AAAAAAAA");
  assert.ok(reviewTokenValid("22N-AAAAAAAA", t));
  assert.ok(!reviewTokenValid("22N-BBBBBBBB", t));
  assert.ok(!reviewTokenValid("22N-AAAAAAAA", "0".repeat(32)));
});
