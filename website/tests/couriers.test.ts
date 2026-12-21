// Courier comparison: ranking, fallback, cancel routing, webhook auth and status words, and "Shadowfax not set up". fetch is mocked; nothing leaves the machine.
import test, { beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import { rankQuotes, pickCourier, courierOf, type Quote } from "../src/server/couriers/model";
import { configuredCouriers, adapterForOrder, quoteAll, chooseCourier, clearQuoteCache } from "../src/server/couriers";
import * as sfx from "../src/server/couriers/shadowfax";
import { isUnknown } from "../src/server/http";
process.env.WEBHOOK_URL_KEY = "1"; // the secret-in-URL form is opt-in; this file tests it
import { POST as sfxHook } from "../src/app/api/webhooks/shadowfax/route";

const KEYS = ["DELHIVERY_TOKEN", "DELHIVERY_PICKUP_NAME", "DELHIVERY_PICKUP_PINCODE", "DELHIVERY_WEBHOOK_AUTH", "SHADOWFAX_TOKEN", "SHADOWFAX_BASE_URL", "SHADOWFAX_PICKUP_NAME", "SHADOWFAX_PICKUP_PINCODE", "SHADOWFAX_WEBHOOK_AUTH", "SHADOWFAX_COD"];
const saved: Record<string, string | undefined> = {}, realFetch = globalThis.fetch;
let calls: string[] = [];
const setDelhivery = () => Object.assign(process.env, { DELHIVERY_TOKEN: "dt", DELHIVERY_PICKUP_NAME: "studio", DELHIVERY_PICKUP_PINCODE: "560001" });
const setShadowfax = () => Object.assign(process.env, { SHADOWFAX_TOKEN: "st", SHADOWFAX_BASE_URL: "https://sfx.test", SHADOWFAX_PICKUP_NAME: "studio" });
beforeEach(() => { for (const k of KEYS) { saved[k] = process.env[k]; delete process.env[k]; } calls = []; clearQuoteCache(); });
afterEach(() => { for (const k of KEYS) { if (saved[k] === undefined) delete process.env[k]; else process.env[k] = saved[k]; } globalThis.fetch = realFetch; });
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { "content-type": "application/json" } });
/** Routes a mocked fetch by URL fragment; anything not listed answers 404 and is recorded. */
const mock = (routes: Record<string, () => Response>) => { globalThis.fetch = (async (u: any) => { const url = String(u); calls.push(url); const k = Object.keys(routes).find((x) => url.includes(x)); return k ? routes[k]() : json({}, 404); }) as typeof fetch; };

const order = (p: Partial<any> = {}) => ({ id: "22N-AAAAAAAA", status: "packed", method: "online", email: "a@b.in", totalPaise: 129900, subtotalPaise: 129900, shippingPaise: 0, codFeePaise: 0, trackingRef: null, createdAt: "2026-01-01T00:00:00Z", lines: [{ name: "Candle", option: "", qty: 1, unitPaise: 129900 }], ...p }) as any;
const addr = { name: "A", phone: "9999999999", line1: "1 Road", line2: "", city: "Pune", state: "MH", pincode: "411001" };
const q = (courier: "delhivery" | "shadowfax", p: Partial<Quote> = {}): Quote => ({ courier, ok: true, serviceable: true, costPaise: 5000, ...p });

test("ranking: cheapest serviceable wins, unserviceable and failed are never cheapest", () => {
  assert.deepEqual(rankQuotes([q("delhivery", { costPaise: 7000 }), q("shadowfax", { costPaise: 6000 })]).map((x) => x.cheapest), [false, true]);
  const r = rankQuotes([q("delhivery", { costPaise: 7000 }), q("shadowfax", { costPaise: 1000, serviceable: false })]);
  assert.deepEqual(r.map((x) => x.cheapest), [true, false]);
  const one = rankQuotes([q("delhivery", { ok: false, serviceable: false, costPaise: undefined }), q("shadowfax", { costPaise: 9000 })]);
  assert.deepEqual(one.map((x) => x.cheapest), [false, true]);
  assert.deepEqual(rankQuotes([q("delhivery", { ok: false, serviceable: false }), q("shadowfax", { ok: false, serviceable: false })]).map((x) => x.cheapest), [false, false]);
  assert.equal(rankQuotes([q("delhivery"), q("shadowfax")])[0].cheapest, true); // a tie goes to Delhivery
});

test("choosing: asked courier, else cheapest, else Delhivery", () => {
  const both: ("delhivery" | "shadowfax")[] = ["delhivery", "shadowfax"];
  assert.equal(pickCourier([q("delhivery", { costPaise: 9000 }), q("shadowfax", { costPaise: 6000 })], both), "shadowfax");
  assert.equal(pickCourier([q("delhivery", { costPaise: 9000 }), q("shadowfax", { costPaise: 6000 })], both, "delhivery"), "delhivery");
  assert.equal(pickCourier([q("delhivery", { ok: false, serviceable: false }), q("shadowfax", { ok: false, serviceable: false })], both), "delhivery"); // nobody priced: Delhivery
  assert.equal(pickCourier([], ["delhivery"], "shadowfax"), null); // asked for one that is not set up
  assert.equal(pickCourier([], ["shadowfax"]), "shadowfax");
  assert.equal(pickCourier([], []), null);
});

test("old orders with no courier saved are Delhivery", () => { assert.equal(courierOf({}), "delhivery"); assert.equal(courierOf({ courier: null }), "delhivery"); assert.equal(courierOf({ courier: "shadowfax" }), "shadowfax"); });

test("Shadowfax not set up: only Delhivery, no prices are asked for, Delhivery is chosen", async () => {
  setDelhivery(); mock({});
  assert.deepEqual(configuredCouriers(), ["delhivery"]);
  assert.equal(sfx.shadowfaxConfigured(), false);
  assert.equal(await chooseCourier(order(), addr), "delhivery");
  assert.equal(calls.length, 0);
  process.env.SHADOWFAX_TOKEN = "x"; // a half-set-up Shadowfax (no address, no pickup name) is still off
  assert.deepEqual(configuredCouriers(), ["delhivery"]);
});

test("both set up: both are asked, the cheaper is chosen, a failing one never blocks", async () => {
  setDelhivery(); setShadowfax();
  mock({
    "pin-codes": () => json({ delivery_codes: [{ postal_code: { pre_paid: "Y", cash: "Y" } }] }),
    "invoice/charges": () => json([{ total_amount: 80.5 }]),
    "expected_tat": () => json({ data: { tat: 4 } }),
    "/api/v1/rate-calculator": () => json({ data: { total_charge: 62, tat: 3 } }),
  });
  const qs = await quoteAll(order(), addr);
  assert.deepEqual(qs.map((x) => [x.courier, x.costPaise, x.etaDays, !!x.cheapest]), [["delhivery", 8050, 4, false], ["shadowfax", 6200, 3, true]]);
  assert.equal(await chooseCourier(order(), addr), "shadowfax");
  const n = calls.length; await quoteAll(order(), addr); assert.equal(calls.length, n, "second look comes from the one-minute memory");
  clearQuoteCache();
  mock({ "pin-codes": () => json({ delivery_codes: [{ postal_code: { pre_paid: "Y" } }] }), "invoice/charges": () => json([{ total_amount: 80 }]), "/api/v1/rate-calculator": () => json({ message: "Failure", error: "bad token" }) });
  const one = await quoteAll(order(), addr);
  assert.equal(one[1].ok, false); assert.match(one[1].note!, /Shadowfax said no: bad token/); assert.equal(one[0].cheapest, true);
  assert.equal(await chooseCourier(order(), addr), "delhivery");
});

test("a courier that does not deliver there is not serviceable; a network error is ok:false", async () => {
  setDelhivery(); setShadowfax();
  mock({ "pin-codes": () => json({ delivery_codes: [] }), "/api/v1/rate-calculator": () => json({ serviceable: false }) });
  clearQuoteCache();
  const [d, s] = await quoteAll(order(), addr);
  assert.deepEqual([d.ok, d.serviceable, s.ok, s.serviceable], [true, false, true, false]);
  globalThis.fetch = (async () => { throw new TypeError("offline"); }) as typeof fetch; clearQuoteCache();
  const down = await quoteAll(order(), addr);
  assert.ok(down.every((x) => !x.ok && !x.serviceable && x.note));
});

test("Shadowfax and cash on delivery: off unless SHADOWFAX_COD=1", async () => {
  setShadowfax(); process.env.SHADOWFAX_PICKUP_PINCODE = "560001"; mock({ "/api/v1/rate-calculator": () => json({ total_charge: 70 }) });
  const cod = order({ method: "cod" });
  const off = await sfx.quote(cod, addr);
  assert.deepEqual([off.ok, off.serviceable, off.note], [true, false, "Cash on delivery not confirmed with Shadowfax"]);
  await assert.rejects(sfx.create(cod, addr), /Cash on delivery is not confirmed/);
  assert.equal(calls.length, 0);
  process.env.SHADOWFAX_COD = "1";
  const on = await sfx.quote(cod, addr);
  assert.deepEqual([on.serviceable, on.costPaise], [true, 7000]);
});

test("Shadowfax booking: awb read, refusal is definite, no awb is unconfirmed", async () => {
  setShadowfax(); process.env.SHADOWFAX_PICKUP_PINCODE = "560001";
  mock({ "/api/v1/orders": () => json({ data: { awb_number: "SF123" } }) });
  assert.deepEqual(await sfx.create(order(), addr), { awb: "SF123" });
  mock({ "/api/v1/orders": () => json({ message: "Failure", error: "bad pincode" }) });
  await assert.rejects(sfx.create(order(), addr), (e: any) => !isUnknown(e) && /bad pincode/.test(e.message));
  mock({ "/api/v1/orders": () => json({ message: "Success" }) });
  await assert.rejects(sfx.create(order(), addr), (e: any) => isUnknown(e));
  mock({ "/api/v1/orders": () => json({ error: "down" }, 503) });
  await assert.rejects(sfx.create(order(), addr), (e: any) => isUnknown(e));
});

test("cancel goes to the courier the order was booked with", async () => {
  setDelhivery(); setShadowfax();
  mock({ "/api/p/edit": () => json({ status: true }), "/api/v1/orders/cancel": () => json({ message: "Success" }) });
  await adapterForOrder({ courier: null }).cancel("D1");
  await adapterForOrder({ courier: "delhivery" }).cancel("D2");
  await adapterForOrder({ courier: "shadowfax" }).cancel("S1");
  assert.deepEqual(calls.map((u) => (u.includes("track.delhivery.com") ? "delhivery" : u.includes("sfx.test") ? "shadowfax" : u)), ["delhivery", "delhivery", "shadowfax"]);
  mock({ "/api/v1/orders/cancel": () => json({ message: "Failure", error: "already picked" }) });
  await assert.rejects(adapterForOrder({ courier: "shadowfax" }).cancel("S2"), /already picked/);
});

test("webhook secret: needed, constant-time, header or ?key=", () => {
  assert.equal(sfx.webhookAuthOk("anything"), false); // no secret set: nothing gets in
  process.env.SHADOWFAX_WEBHOOK_AUTH = "s3cret";
  assert.equal(sfx.webhookAuthOk("s3cret"), true);
  assert.equal(sfx.webhookAuthOk("Token s3cret"), true);
  assert.equal(sfx.webhookAuthOk("Bearer s3cret"), true);
  assert.equal(sfx.webhookAuthOk(null, "s3cret"), true);
  assert.equal(sfx.webhookAuthOk("s3creT"), false);
  assert.equal(sfx.webhookAuthOk(null, null), false);
  assert.equal(sfx.webhookAuthOk(""), false);
});

test("status words: shipped, delivered, problems", () => {
  for (const s of ["picked_up", "In Transit", "out-for-delivery", "dispatched"]) assert.equal(sfx.mapStatus(s), "shipped", s);
  assert.equal(sfx.mapStatus("Delivered"), "delivered");
  for (const s of ["", "created", "assigned", "rto_initiated", "undelivered", "RTO delivered"]) assert.equal(sfx.mapStatus(s), null, s);
  assert.equal(sfx.classifyStatus("undelivered", "no one home")?.kind, "ndr");
  assert.equal(sfx.classifyStatus("rto_initiated")?.kind, "rto_initiated");
  assert.equal(sfx.classifyStatus("RTO delivered")?.kind, "rto_delivered");
  assert.equal(sfx.classifyStatus("delivered"), null);
});

test("Shadowfax webhook route: wrong or missing secret is refused, right secret on an unknown order is accepted quietly", async () => {
  process.env.SHADOWFAX_WEBHOOK_AUTH = "s3cret";
  const post = (headers: Record<string, string>, body: unknown, url = "http://x/api/webhooks/shadowfax") => sfxHook(new Request(url, { method: "POST", headers, body: JSON.stringify(body) }));
  assert.equal((await post({}, {})).status, 401);
  assert.equal((await post({ authorization: "nope" }, {})).status, 401);
  assert.equal((await post({ authorization: "s3cret" }, { client_order_id: "22N-00000000", status: "delivered" })).status, 200);
  assert.equal((await post({}, { client_order_id: "x", status: "delivered" }, "http://x/w?key=s3cret")).status, 200);
  assert.equal((await sfxHook(new Request("http://x/w", { method: "POST", headers: { authorization: "s3cret" }, body: "{oops" }))).status, 400);
});

test("Delhivery cancel: a 200 reply that says Failure is an error, a clean reply is not", async () => {
  setDelhivery();
  const { cancelShipment } = await import("../src/server/delhivery");
  mock({ "/api/p/edit": () => json({ status: "Failure", error: "Incorrect Waybill/OrderID, please try again" }) });
  await assert.rejects(() => cancelShipment("123"), /Incorrect Waybill/);
  mock({ "/api/p/edit": () => json({ status: true, order_id: "22N-00000000" }) });
  await cancelShipment("123");
});

test("Delhivery quote carries a cost breakdown that adds up to the price", async () => {
  setDelhivery();
  const { quote } = await import("../src/server/couriers/delhivery");
  mock({ "pin-codes": () => json({ delivery_codes: [{ postal_code: { pre_paid: "Y", cash: "Y" } }] }), "invoice/charges": () => json([{ charge_DL: 52, charge_COD: 40, gross_amount: 95.92, total_amount: 113.18 }]), "expected_tat": () => json({ data: { tat: 5 } }) });
  const q = await quote({ ...order(), method: "cod" } as any, addr);
  assert.equal(q.costPaise, 11318);
  assert.deepEqual(q.lines?.map((l) => l.label), ["Freight", "Cash on delivery fee", "Fuel and other surcharges", "GST"]);
  assert.equal(q.lines?.reduce((n, l) => n + l.paise, 0), 11318);
});
