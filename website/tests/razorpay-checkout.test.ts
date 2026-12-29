// Razorpay Standard Checkout: order creation, reuse of an open order, and error mapping. fetch is mocked; nothing leaves the machine.
import test, { beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { createRazorpayOrder, existingRazorpayOrder, razorpayKeyId, verifyCheckoutSignature, PAY_WINDOW_SEC } from "../src/server/razorpay";

const KEYS = ["RAZORPAY_KEY_ID", "RAZORPAY_KEY_SECRET"];
const saved: Record<string, string | undefined> = {}, realFetch = globalThis.fetch;
let seen: { url: string; init?: RequestInit }[] = [];
beforeEach(() => { for (const k of KEYS) saved[k] = process.env[k]; process.env.RAZORPAY_KEY_ID = "rzp_test_abc"; process.env.RAZORPAY_KEY_SECRET = "sec"; seen = []; });
afterEach(() => { for (const k of KEYS) { if (saved[k] === undefined) delete process.env[k]; else process.env[k] = saved[k]; } globalThis.fetch = realFetch; });
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { "content-type": "application/json" } });
const mock = (r: () => Response) => { globalThis.fetch = (async (u: any, init?: RequestInit) => { seen.push({ url: String(u), init }); return r(); }) as typeof fetch; };

test("creates a Razorpay order in paise with our order id as the receipt", async () => {
  mock(() => json({ id: "order_X1" }));
  const o = await createRazorpayOrder({ orderId: "22N-AAAAAAAA", amountPaise: 194000 });
  assert.equal(o.id, "order_X1");
  assert.equal(seen[0].url, "https://api.razorpay.com/v1/orders");
  const body = JSON.parse(String(seen[0].init?.body));
  assert.equal(body.amount, 194000); assert.equal(body.currency, "INR"); assert.equal(body.receipt, "22N-AAAAAAAA");
  assert.equal((seen[0].init?.headers as any).Authorization ?? (seen[0].init?.headers as any).authorization, "Basic " + btoa("rzp_test_abc:sec"));
});

test("a refused order surfaces as an error so checkout can cancel and release stock", async () => {
  mock(() => json({ error: { description: "Authentication failed" } }, 401));
  await assert.rejects(() => createRazorpayOrder({ orderId: "22N-AAAAAAAA", amountPaise: 100 }), /razorpay 401/);
});

test("a response without an order id is an error", async () => {
  mock(() => json({}));
  await assert.rejects(() => createRazorpayOrder({ orderId: "22N-AAAAAAAA", amountPaise: 100 }));
});

test("an open order with the same amount is reused; a paid or different one is not", async () => {
  mock(() => json({ status: "created", amount: 500, currency: "INR" }));
  assert.equal(await existingRazorpayOrder("order_A", 500), "order_A");
  mock(() => json({ status: "paid", amount: 500, currency: "INR" }));
  assert.equal(await existingRazorpayOrder("order_A", 500), null);
  mock(() => json({ status: "created", amount: 600, currency: "INR" }));
  assert.equal(await existingRazorpayOrder("order_A", 500), null);
  assert.equal(await existingRazorpayOrder("plink_old", 500), null);
});

test("only the public key id is exposed, and the pay window matches the stock hold", () => {
  assert.equal(razorpayKeyId(), "rzp_test_abc");
  assert.equal(PAY_WINDOW_SEC, 1800);
});

test("the popup's receipt verifies only with our key secret and the exact order and payment ids", async () => {
  const sig = createHmac("sha256", "sec").update("order_X1|pay_Y2").digest("hex");
  assert.equal(await verifyCheckoutSignature("order_X1", "pay_Y2", sig), true);
  assert.equal(await verifyCheckoutSignature("order_X1", "pay_OTHER", sig), false); // receipt for a different payment
  assert.equal(await verifyCheckoutSignature("order_OTHER", "pay_Y2", sig), false); // receipt for a different order
  assert.equal(await verifyCheckoutSignature("order_X1", "pay_Y2", createHmac("sha256", "wrong").update("order_X1|pay_Y2").digest("hex")), false);
  assert.equal(await verifyCheckoutSignature("order_X1", "pay_Y2", ""), false);
  delete process.env.RAZORPAY_KEY_SECRET;
  assert.equal(await verifyCheckoutSignature("order_X1", "pay_Y2", sig), false); // no secret configured: never passes
});
