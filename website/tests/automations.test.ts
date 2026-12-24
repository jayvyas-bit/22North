import test from "node:test";
import assert from "node:assert/strict";
import { DEFAULT_AUTO, parseAuto, cartStage, runCartJob, runSummaryJob, runBackupJob, runReviewJob, runRefillJob, refillDue, runWinbackJob, winbackDue, buyerName, isSundayIST, istDate, yesterdayIST, CAP, type Ctx, type CartRow, type CartStore, type ReviewRow, type RefillRow, type Mail } from "../src/server/automations";
import { dailyAuthorized } from "../src/server/cron";
import { zipFiles, crc32 } from "../src/server/zip";

const H = 3600e3, D = 864e5;
const NOW = Date.parse("2026-12-20T02:30:00Z"); // Sunday 08:00 India time
const MON = Date.parse("2026-12-21T02:30:00Z");
const iso = (ms: number) => new Date(ms).toISOString();

function rig(over: Partial<Ctx> = {}, cfg = DEFAULT_AUTO) {
  const sent: Mail[] = [], claimed = new Set<string>();
  const ctx: Ctx = {
    now: NOW, dry: false, cfg, site: { url: "https://shop.test" }, ownerEmail: "owner@test.in", emailReady: true, linksReady: true,
    send: async (m) => { sent.push(m); return true; },
    claim: async (k, r) => { if (claimed.has(k + "|" + r)) return false; claimed.add(k + "|" + r); return true; },
    release: async (k, r) => { claimed.delete(k + "|" + r); },
    unsubUrl: (e) => `https://shop.test/api/unsubscribe?e=${e}&t=x`, reviewUrl: (id) => `https://shop.test/review?o=${id}&t=y`,
    ...over,
  };
  return { ctx, sent, claimed };
}
const on = (c: Partial<typeof DEFAULT_AUTO>) => ({ ...DEFAULT_AUTO, ...c });

// ---- config ----
test("every automation is off by default, and saved values are clamped", () => {
  const d = parseAuto(undefined);
  assert.deepEqual(d, DEFAULT_AUTO);
  assert.ok(!d.cart.on && !d.summary.on && !d.backup.on && !d.review.on);
  const c = parseAuto({ cart: { on: true, afterHours: 9999, code: "bad code!" }, review: { on: "yes", afterDays: 0 } });
  assert.equal(c.cart.afterHours, 72); assert.equal(c.cart.code, ""); assert.equal(c.review.on, false); assert.equal(c.review.afterDays, 3);
});

// ---- 1. carts ----
const cart = (o: Partial<CartRow> = {}): CartRow => ({ email: "a@x.in", items: [{ key: "p1-0-0", qty: 1 }], savedAt: iso(NOW - 25 * H), remindedAt: null, optedOut: false, orderedSince: false, ...o });
function store(rows: CartRow[], o: Partial<CartStore> = {}) {
  const first = new Set(rows.filter((r) => r.remindedAt).map((r) => r.email));
  const s: CartStore = {
    list: async () => rows, price: async (it) => ({ lines: it.map((i) => ({ name: "Sandal", qty: i.qty })) }),
    claimFirst: async (e) => { if (first.has(e)) return false; first.add(e); return true; }, releaseFirst: async (e) => { first.delete(e); },
    couponOk: async (c) => c === "WELCOME", ...o,
  };
  return s;
}
const cfgCart = (c: Partial<typeof DEFAULT_AUTO.cart> = {}) => on({ cart: { ...DEFAULT_AUTO.cart, on: true, ...c } });

test("cart eligibility: age, already reminded, opted out, ordered since", () => {
  const c = cfgCart().cart;
  assert.equal(cartStage(cart(), c, NOW), "first");
  assert.equal(cartStage(cart({ savedAt: iso(NOW - 23 * H) }), c, NOW), null);
  assert.equal(cartStage(cart({ optedOut: true }), c, NOW), null);
  assert.equal(cartStage(cart({ orderedSince: true }), c, NOW), null);
  assert.equal(cartStage(cart({ remindedAt: iso(NOW - 30 * H) }), c, NOW), null);           // reminder 2 is off
  const two = cfgCart({ second: true }).cart;
  assert.equal(cartStage(cart({ remindedAt: iso(NOW - 47 * H) }), two, NOW), null);
  assert.equal(cartStage(cart({ remindedAt: iso(NOW - 49 * H) }), two, NOW), "second");
  assert.equal(cartStage(cart({ remindedAt: iso(NOW - 49 * H), optedOut: true }), two, NOW), null);
});
test("cart job sends once, and a second run sends nothing", async () => {
  const { ctx, sent } = rig({}, cfgCart());
  const rows = [cart()], st = store(rows);
  const r1 = await runCartJob(ctx, st);
  assert.equal(r1.sent, 1); assert.equal(sent.length, 1); assert.equal(sent[0].to, "a@x.in"); assert.ok(sent[0].unsubscribeUrl);
  const r2 = await runCartJob(ctx, st);
  assert.equal(r2.sent, 0); assert.equal(sent.length, 1);
});
test("cart reminder 2 carries only an existing, valid code, and is sent once", async () => {
  const mk = async (code: string) => {
    const { ctx, sent } = rig({}, cfgCart({ second: true, code }));
    const st = store([cart({ remindedAt: iso(NOW - 50 * H) })]);
    await runCartJob(ctx, st); await runCartJob(ctx, st);
    return sent;
  };
  const good = await mk("WELCOME"); assert.equal(good.length, 1); assert.match(good[0].text, /WELCOME/);
  const bad = await mk("GHOST"); assert.equal(bad.length, 1); assert.doesNotMatch(bad[0].text, /GHOST/);
});
test("cart job never mails opted-out or already-ordered people, and respects the cap", async () => {
  const many = Array.from({ length: 30 }, (_, i) => cart({ email: `u${i}@x.in`, savedAt: iso(NOW - (100 - i) * H) }));
  const { ctx, sent } = rig({}, cfgCart());
  const st = store([...many, cart({ email: "no@x.in", optedOut: true }), cart({ email: "bought@x.in", orderedSince: true })]);
  const r = await runCartJob(ctx, st);
  assert.equal(sent.length, CAP); assert.equal(r.sent, CAP);
  assert.ok(!sent.some((m) => m.to === "no@x.in" || m.to === "bought@x.in"));
  await runCartJob(ctx, st); // next day: the rest, still no repeats
  assert.equal(sent.length, 30); assert.equal(new Set(sent.map((m) => m.to)).size, 30);
});
test("cart job: a failed send is given back so it can be retried; no email set up means no claim", async () => {
  const { ctx, sent } = rig({ send: async () => false }, cfgCart());
  const rows = [cart()], st = store(rows);
  const r = await runCartJob(ctx, st);
  assert.equal(r.sent, 0); assert.equal(sent.length, 0);
  assert.ok(await st.claimFirst("a@x.in"), "the claim was released after the failed send");
  const off = rig({ emailReady: false }, cfgCart()); const r2 = await runCartJob(off.ctx, store([cart()]));
  assert.equal(r2.status, "skipped"); assert.equal(off.sent.length, 0);
  const nolinks = rig({ linksReady: false }, cfgCart()); assert.equal((await runCartJob(nolinks.ctx, store([cart()]))).status, "skipped");
});
test("cart job dry run sends and claims nothing", async () => {
  const { ctx, sent, claimed } = rig({ dry: true }, cfgCart());
  const r = await runCartJob(ctx, store([cart()]));
  assert.equal(r.found, 1); assert.equal(r.sent, 0); assert.equal(sent.length, 0); assert.equal(claimed.size, 0);
});

// ---- 2. summary ----
const SUM = { toPack: 2, toShip: 1, codToConfirm: 1, returnsWaiting: 0, messagesUnanswered: 3, lowStock: [{ name: "Sandal", left: 2 }], yesterday: { count: 3, paise: 255000 } };
test("daily summary: sends once a day, includes the numbers, goes to the owner", async () => {
  const { ctx, sent } = rig({}, on({ summary: { on: true, always: false } }));
  const st = { gather: async () => SUM };
  assert.equal((await runSummaryJob(ctx, st)).sent, 1);
  assert.equal(sent[0].to, "owner@test.in"); assert.match(sent[0].text, /Orders to pack: 2/); assert.match(sent[0].text, /₹2,550/); assert.match(sent[0].text, /Sandal: 2 left/);
  assert.equal((await runSummaryJob(ctx, st)).sent, 0); assert.equal(sent.length, 1);
});
test("daily summary: quiet days send nothing unless 'always' is on", async () => {
  const quiet = { toPack: 0, toShip: 0, codToConfirm: 0, returnsWaiting: 0, messagesUnanswered: 0, lowStock: [], yesterday: { count: 1, paise: 10000 } };
  const a = rig({}, on({ summary: { on: true, always: false } })); assert.equal((await runSummaryJob(a.ctx, { gather: async () => quiet })).status, "skipped"); assert.equal(a.sent.length, 0);
  const b = rig({}, on({ summary: { on: true, always: true } })); assert.equal((await runSummaryJob(b.ctx, { gather: async () => quiet })).sent, 1);
  const c = rig({ ownerEmail: null }, on({ summary: { on: true, always: true } })); assert.equal((await runSummaryJob(c.ctx, { gather: async () => SUM })).status, "skipped"); assert.equal(c.sent.length, 0);
});

// ---- 3. backup ----
test("backup note goes out on Sundays only (India time), once", async () => {
  assert.ok(isSundayIST(NOW)); assert.ok(!isSundayIST(MON));
  assert.ok(isSundayIST(Date.parse("2026-12-19T20:00:00Z")), "Sunday 01:30 in India is still Saturday in UTC");
  const sun = rig({}, on({ backup: { on: true } }));
  assert.equal((await runBackupJob(sun.ctx)).sent, 1); assert.equal((await runBackupJob(sun.ctx)).sent, 0); assert.equal(sun.sent.length, 1);
  const mon = rig({ now: MON }, on({ backup: { on: true } }));
  assert.equal((await runBackupJob(mon.ctx)).status, "skipped"); assert.equal(mon.sent.length, 0);
  const forced = rig({ now: MON, force: true }, on({ backup: { on: true } })); assert.equal((await runBackupJob(forced.ctx)).sent, 1);
});
test("India-time helpers", () => {
  assert.equal(istDate(Date.parse("2026-12-19T19:00:00Z")), "2026-12-20");
  const y = yesterdayIST(NOW); assert.equal(iso(y.to), "2026-12-19T18:30:00.000Z"); assert.equal(y.to - y.from, D);
});
test("the zip is a valid archive", () => {
  assert.equal(crc32(new TextEncoder().encode("123456789")), 0xcbf43926);
  const z = zipFiles([{ name: "a.csv", data: "x,y\r\n1,2\r\n" }, { name: "b.csv", data: "é" }]);
  assert.equal(z[0], 0x50); assert.equal(z[1], 0x4b);
  assert.equal(new DataView(z.buffer, z.byteLength - 22, 22).getUint16(10, true), 2);
});

// ---- 4. reviews ----
const ord = (o: Partial<ReviewRow> = {}): ReviewRow => ({ id: "22N-AAAA0001", email: "b@x.in", name: "Asha Rao", deliveredAt: iso(NOW - 8 * D), lines: [{ name: "Sandal" }], reviewed: false, optedOut: false, ...o });
const rstore = (rows: ReviewRow[]) => ({ delivered: async () => rows });
const rcfg = on({ review: { on: true, afterDays: 7 } });
test("review request: only delivered 7+ days ago, not reviewed, not opted out, not too old", async () => {
  const { ctx, sent } = rig({}, rcfg);
  const rows = [ord(), ord({ id: "2", deliveredAt: iso(NOW - 3 * D) }), ord({ id: "3", reviewed: true }), ord({ id: "4", optedOut: true }), ord({ id: "5", deliveredAt: iso(NOW - 90 * D) })];
  const r = await runReviewJob(ctx, rstore(rows));
  assert.equal(r.sent, 1); assert.equal(sent.length, 1); assert.match(sent[0].text, /review\?o=22N-AAAA0001/); assert.ok(sent[0].unsubscribeUrl);
});
test("review request: once per order, a second run sends nothing", async () => {
  const { ctx, sent } = rig({}, rcfg), st = rstore([ord()]);
  await runReviewJob(ctx, st); const r2 = await runReviewJob(ctx, st);
  assert.equal(sent.length, 1); assert.equal(r2.sent, 0);
});
test("review request: cap per run, and the rest go next time", async () => {
  const rows = Array.from({ length: 25 }, (_, i) => ord({ id: `22N-${i}`, email: `c${i}@x.in` }));
  const { ctx, sent } = rig({}, rcfg), st = rstore(rows);
  await runReviewJob(ctx, st); assert.equal(sent.length, CAP);
  await runReviewJob(ctx, st); assert.equal(sent.length, 25); assert.equal(new Set(sent.map((m) => m.to)).size, 25);
});
test("review request: no signing secret or no email set up means nothing is sent", async () => {
  const a = rig({ linksReady: false }, rcfg); assert.equal((await runReviewJob(a.ctx, rstore([ord()]))).status, "skipped"); assert.equal(a.sent.length, 0);
  const b = rig({ reviewUrl: () => null }, rcfg); assert.equal((await runReviewJob(b.ctx, rstore([ord()]))).status, "skipped");
  const c = rig({ emailReady: false }, rcfg); assert.equal((await runReviewJob(c.ctx, rstore([ord()]))).sent, 0);
  const d = rig({ dry: true }, rcfg); const r = await runReviewJob(d.ctx, rstore([ord()])); assert.equal(r.found, 1); assert.equal(d.sent.length, 0); assert.equal(d.claimed.size, 0);
});

// ---- cron auth ----
test("daily cron: needs the exact bearer secret; with no secret it is refused everywhere", () => {
  assert.equal(dailyAuthorized("Bearer s3cret", "s3cret", "production"), true);
  assert.equal(dailyAuthorized("Bearer wrong!", "s3cret", "production"), false);
  assert.equal(dailyAuthorized(null, "s3cret", "production"), false);
  assert.equal(dailyAuthorized("Bearer ", "s3cret", "development"), false);
  assert.equal(dailyAuthorized(null, undefined, "production"), false);
  assert.equal(dailyAuthorized(null, "", "production"), false);
  assert.equal(dailyAuthorized(null, undefined, "development"), false);
});

test("checkout schema: control characters and RTL overrides are refused in names and addresses", async () => {
  const { CheckoutBody } = await import("../src/server/checkout-schema");
  const base = { items: [{ key: "p1-0-0", qty: 1 }], method: "cod", idempotencyKey: "00000000-0000-4000-8000-000000000000", email: "a@b.co", phone: "9820012345", name: "Asha", line1: "12 Lake Road", city: "Thane", state: "Maharashtra", pincode: "400601" };
  assert.equal(CheckoutBody.safeParse(base).success, true);
  for (const bad of ["a\u0000b", "a\nb", "a\u202eb"]) assert.equal(CheckoutBody.safeParse({ ...base, name: bad }).success, false);
  assert.equal(CheckoutBody.safeParse({ ...base, line2: "x\u0000" }).success, false);
});

// ---- 5. refill reminders ----
const rf = (o: Partial<RefillRow> = {}): RefillRow => ({ id: "22N-REFILL01", email: "c@x.in", name: "Asha Rao", deliveredAt: iso(NOW - 26 * D), lines: [{ name: "Stone Candle", kind: "candle" }], orderedSince: false, optedOut: false, ...o });
const fcfg = on({ refill: { on: true, candleDays: 25, incenseDays: 20 } });
const fstore = (rows: RefillRow[]) => ({ delivered: async () => rows });
test("refill config is clamped", () => {
  const c = parseAuto({ refill: { on: true, candleDays: 1, incenseDays: 9999 } });
  assert.equal(c.refill.on, true); assert.equal(c.refill.candleDays, 7); assert.equal(c.refill.incenseDays, 90);
});
test("refill: candles after 25 days, incense after 20, decor never, and not too old", () => {
  const c = fcfg.refill;
  assert.ok(refillDue(rf(), c, NOW));
  assert.ok(!refillDue(rf({ deliveredAt: iso(NOW - 24 * D) }), c, NOW));
  assert.ok(refillDue(rf({ deliveredAt: iso(NOW - 21 * D), lines: [{ name: "Sandal", kind: "incense" }] }), c, NOW));
  assert.ok(!refillDue(rf({ lines: [{ name: "Clay Vessel", kind: "other" }] }), c, NOW));
  assert.ok(refillDue(rf({ deliveredAt: iso(NOW - 21 * D), lines: [{ name: "Candle", kind: "candle" }, { name: "Sandal", kind: "incense" }] }), c, NOW), "the sooner item counts");
  assert.ok(!refillDue(rf({ deliveredAt: iso(NOW - 80 * D) }), c, NOW), "old customers are not mailed when switched on");
});
test("refill: skipped for opted out and for people who already ordered again", () => {
  assert.ok(!refillDue(rf({ optedOut: true }), fcfg.refill, NOW));
  assert.ok(!refillDue(rf({ orderedSince: true }), fcfg.refill, NOW));
});
test("refill: preview sends nothing; real run sends once per order", async () => {
  const dry = rig({ dry: true }, fcfg);
  const d = await runRefillJob(dry.ctx, fstore([rf()]));
  assert.equal(d.found, 1); assert.equal(dry.sent.length, 0); assert.equal(dry.claimed.size, 0);
  const r = rig({}, fcfg), st = fstore([rf(), rf({ id: "22N-REFILL02", email: "d@x.in" })]);
  const a = await runRefillJob(r.ctx, st); assert.equal(a.sent, 2);
  assert.match(r.sent[0].subject, /candle/i); assert.ok(r.sent[0].unsubscribeUrl);
  const b = await runRefillJob(r.ctx, st); assert.equal(b.sent, 0, "never twice for the same order");
});
test("refill: a failed send is released so it is tried again, and the daily limit holds", async () => {
  const f = rig({ send: async () => false }, fcfg);
  const a = await runRefillJob(f.ctx, fstore([rf()])); assert.equal(a.sent, 0); assert.equal(f.claimed.size, 0);
  const many = Array.from({ length: CAP + 5 }, (_, i) => rf({ id: "22N-R" + i, email: `u${i}@x.in` }));
  const m = rig({}, fcfg); const r = await runRefillJob(m.ctx, fstore(many)); assert.equal(r.sent, CAP);
});
test("refill: no email set up or no secret means nothing goes out", async () => {
  const a = rig({ emailReady: false }, fcfg); assert.equal((await runRefillJob(a.ctx, fstore([rf()]))).status, "skipped");
  const b = rig({ linksReady: false }, fcfg); assert.equal((await runRefillJob(b.ctx, fstore([rf()]))).status, "skipped"); assert.equal(b.sent.length, 0);
});

// ---- 6. win-back ----
const wcfg = on({ winback: { on: true, afterDays: 60 } });
test("win-back config is clamped", () => { const c = parseAuto({ winback: { on: true, afterDays: 1 } }); assert.equal(c.winback.afterDays, 30); assert.equal(parseAuto({}).winback.on, false); });
test("win-back: 60+ days, not ordered since, not opted out, not too old; decor counts too", () => {
  const w = (o: Partial<RefillRow>) => winbackDue(rf({ deliveredAt: iso(NOW - 65 * D), ...o }), 60, NOW);
  assert.ok(w({})); assert.ok(w({ lines: [{ name: "Vessel", kind: "other" }] }));
  assert.ok(!w({ orderedSince: true })); assert.ok(!w({ optedOut: true }));
  assert.ok(!w({ deliveredAt: iso(NOW - 50 * D) })); assert.ok(!w({ deliveredAt: iso(NOW - 120 * D) }));
});
test("win-back: preview sends nothing; real run once per order", async () => {
  const st = fstore([rf({ deliveredAt: iso(NOW - 65 * D) })]);
  const d = rig({ dry: true }, wcfg); assert.equal((await runWinbackJob(d.ctx, st)).found, 1); assert.equal(d.sent.length, 0);
  const r = rig({}, wcfg); assert.equal((await runWinbackJob(r.ctx, st)).sent, 1); assert.equal((await runWinbackJob(r.ctx, st)).sent, 0);
});

// ---- greeting name, campaign tags, decor win-back ----
import { winbackRequest, refillRequest } from "../src/server/email-auto";
test("buyerName: never greets a gift recipient", () => {
  assert.equal(buyerName("asha.mehta@gmail.com", "Asha Mehta", ["Asha Mehta"]), "Asha Mehta", "single order, name is in the email");
  assert.equal(buyerName("a1234@gmail.com", "Priya Shah", ["Priya Shah"]), undefined, "single order, cannot tell: no name");
  assert.equal(buyerName("x@y.in", "Asha", ["Asha", "Asha", "Priya"]), "Asha", "the name most orders ship to");
  assert.equal(buyerName("x@y.in", "Priya", ["Asha", "Asha", "Priya"]), undefined, "the gift order is not greeted by the recipient");
  assert.equal(buyerName("x@y.in", "Asha", ["Asha", "Priya"]), undefined, "a tie is not guessed");
  assert.equal(buyerName("x@y.in", "", []), undefined);
});
test("emails carry campaign tags on the button and the product links", () => {
  const S = { url: "https://shop.test" }, l = [{ name: "Stone Candle", qty: 1, option: "Oud, 150 g" }];
  const r = refillRequest(S, { name: "Asha", lines: l, days: 26, kind: "candle" }, "#"), w = winbackRequest(S, { name: "Asha", lines: l, days: 65 }, "#");
  assert.match(r.html, /account\?utm_source=22north&(amp;)?utm_medium=email&(amp;)?utm_campaign=refill/); assert.match(r.html, /utm_campaign=refill/g);
  assert.match(w.text, /utm_campaign=winback/); assert.match(r.text, /utm_campaign=refill/);
});
test("win-back: a decor-only buyer gets no 'evening ritual' wording", () => {
  const S = { url: "https://shop.test" }, v = [{ name: "Clay Vessel", qty: 1 }];
  const d = winbackRequest(S, { name: "Asha", lines: v, days: 65, ritual: false }, "#"), c = winbackRequest(S, { name: "Asha", lines: v, days: 65, ritual: true }, "#");
  assert.ok(!/ritual|lighting/i.test(d.subject + d.html + d.text)); assert.ok(/ritual/i.test(c.text));
  assert.match(d.subject, /how is the Clay Vessel looking/i);
});

// ---- one-tap link, subject length, picture and colour per product ----
import { againToken, againValid, againUrl } from "../src/server/carts";
test("refill link: signed per order, opens only that order", () => {
  process.env.CRON_SECRET = process.env.CRON_SECRET || "test-secret";
  const t = againToken("22N-AAAA0001");
  assert.ok(againValid("22N-AAAA0001", t)); assert.ok(!againValid("22N-AAAA0002", t)); assert.ok(!againValid("22N-AAAA0001", "x".repeat(32)));
  assert.match(againUrl("https://shop.test", "22N-AAAA0001")!, /^https:\/\/shop\.test\/checkout\?again=22N-AAAA0001\.[0-9a-f]{32}$/);
});
test("refill email: direct link skips sign-in wording; subjects fit a phone; pictures match the product", () => {
  const S = { url: "https://shop.test" }, long = [{ name: "Stone Candle", qty: 1, option: "The White Hour, 150 g" }];
  const d = refillRequest(S, { name: "Asha", lines: long, days: 26, kind: "candle" }, "#", "https://shop.test/checkout?again=X.Y");
  assert.match(d.html, /checkout\?again=X\.Y&(amp;)?utm_campaign|checkout\?again=X\.Y\?|checkout\?again=X\.Y&/); assert.ok(/No sign-in needed/.test(d.text)); assert.ok(!/Sign in and tap/.test(d.text));
  assert.ok(d.subject.length <= 46, d.subject);
  const f = refillRequest(S, { name: "Asha", lines: long, days: 26, kind: "candle" }, "#");
  assert.ok(/Sign in and tap/.test(f.text), "without a link it falls back to the account");
  assert.match(d.html, /hero-lit/); assert.match(refillRequest(S, { lines: [{ name: "Morning Sandal", qty: 1 }], days: 21, kind: "incense" }, "#").html, /hero-incense/);
  const w = winbackRequest(S, { name: "Rohan Subramanian", lines: [{ name: "Terracotta Jar with Lid", qty: 1, option: "Sand" }], days: 70, ritual: false }, "#");
  assert.ok(w.subject.length <= 46, w.subject);
});

// ---- email results: tagging, names, and the numbers ----
import { tagLinks, summarize, roi, CAMPAIGNS, SALES, CAMPAIGN } from "../src/server/email-metrics-core";
const SITE = "https://22north-website.vercel.app";
test("tagLinks tags shop links in html and text, once, and leaves API links alone", () => {
  const html = `<a href="${SITE}/shop">a</a> <a href="${SITE}/checkout?again=1#x">b</a> <a href="${SITE}/api/unsubscribe?e=a&t=b">u</a> <a href="${SITE}/shop?utm_campaign=refill">c</a> <a href="https://elsewhere.com/x">d</a>`;
  const out = tagLinks(html, SITE, "winback");
  assert.match(out, /\/shop\?utm_source=22north&utm_medium=email&utm_campaign=winback"/);
  assert.match(out, /again=1&utm_source=22north&utm_medium=email&utm_campaign=winback#x"/);
  assert.match(out, /\/api\/unsubscribe\?e=a&t=b"/);
  assert.equal((out.match(/utm_campaign=refill/g) ?? []).length, 1);
  assert.doesNotMatch(out, /elsewhere\.com[^"]*utm_/);
  assert.equal(tagLinks("see " + SITE + "/shop now", SITE, "refill"), `see ${SITE}/shop?utm_source=22north&utm_medium=email&utm_campaign=refill now`);
  assert.equal(tagLinks(html, SITE, "Bad Name!"), html);
});
test("every campaign name is valid and sales emails are a subset", () => {
  for (const k of Object.keys(CAMPAIGNS)) assert.match(k, CAMPAIGN);
  for (const k of SALES) assert.ok(k in CAMPAIGNS);
});
test("summarize: rows, cost, per-campaign and sales-only totals", () => {
  const r = summarize({ sent: { refill: 100, "order-shipped": 200 }, visits: { refill: 30, "order-shipped": 50 }, orders: { refill: { n: 4, paise: 400000 } } }, 8);
  assert.equal(r.rows[0].campaign, "refill");
  assert.equal(r.rows[0].costPaise, 800);
  assert.equal(r.total.sent, 300);
  assert.equal(r.salesTotal.sent, 100);
  assert.equal(r.salesTotal.revenuePaise, 400000);
  assert.equal(roi(400000, 800), 500);
  assert.equal(roi(0, 0), null);
});
test("sendEmail without a key sends and counts nothing", async () => {
  delete process.env.RESEND_API_KEY;
  const { sendEmail } = await import("../src/server/email");
  assert.equal(await sendEmail({ to: "a@b.in", subject: "s", html: "h", text: "t", campaign: "refill" }), false);
});

// ---- one marketing email per person per week ----
function weekRig(over: Partial<Ctx> = {}, cfg = DEFAULT_AUTO) {
  const mailed = new Map<string, number>();
  const r = rig({
    quiet: async (e) => (mailed.get(e) ?? -Infinity) > NOW - 7 * D, mark: async (e) => { mailed.set(e, NOW); }, ...over,
  }, cfg);
  return { ...r, mailed };
}
const both = on({ review: { on: true, afterDays: 7 }, refill: { ...DEFAULT_AUTO.refill, on: true } });
test("first run: an order due both a review and a refill gets one email, the refill waits", async () => {
  const { ctx, sent } = weekRig({}, both);
  await runReviewJob(ctx, rstore([ord({ id: "O1", email: "d@x.in", deliveredAt: iso(NOW - 30 * D) })]));
  const r = await runRefillJob(ctx, fstore([rf({ id: "O1", email: "d@x.in", deliveredAt: iso(NOW - 30 * D) })]));
  assert.deepEqual(sent.map((m) => m.campaign), ["review-request"]);
  assert.equal(r.sent, 0); assert.match(r.note, /1 held back/);
});
test("a held-back email is not used up: it goes once the week is over", async () => {
  const { ctx, sent, claimed } = weekRig({}, both);
  await runReviewJob(ctx, rstore([ord({ id: "O1", email: "d@x.in", deliveredAt: iso(NOW - 30 * D) })]));
  await runRefillJob(ctx, fstore([rf({ id: "O1", email: "d@x.in", deliveredAt: iso(NOW - 30 * D) })]));
  assert.ok(!claimed.has("refill|O1"));
  const later = rig({ now: NOW + 8 * D, quiet: async () => false, mark: async () => {}, claim: ctx.claim, release: ctx.release }, both);
  await runRefillJob(later.ctx, fstore([rf({ id: "O1", email: "d@x.in", deliveredAt: iso(NOW - 25 * D) })]));
  assert.equal(later.sent.length, 1);
});
test("two orders by one person get one review request this week, not two", async () => {
  const { ctx, sent } = weekRig({}, rcfg);
  const r = await runReviewJob(ctx, rstore([ord({ id: "A", email: "e@x.in" }), ord({ id: "B", email: "e@x.in" })]));
  assert.equal(sent.length, 1); assert.equal(r.sent, 1);
});
test("other people are not held back by someone else's email", async () => {
  const { ctx, sent } = weekRig({}, rcfg);
  await runReviewJob(ctx, rstore([ord({ id: "A", email: "e@x.in" }), ord({ id: "B", email: "f@x.in" })]));
  assert.equal(sent.length, 2);
});
test("a failed send does not count as emailing the person", async () => {
  const { ctx, mailed } = weekRig({ send: async () => false }, rcfg);
  await runReviewJob(ctx, rstore([ord({ email: "g@x.in" })]));
  assert.equal(mailed.size, 0);
});
test("cart reminders always go, but count toward the week", async () => {
  const { ctx, sent, mailed } = weekRig({}, cfgCart());
  mailed.set("a@x.in", NOW - D);
  await runCartJob(ctx, store([cart()]));
  assert.equal(sent.length, 1); assert.equal(mailed.get("a@x.in"), NOW);
});
