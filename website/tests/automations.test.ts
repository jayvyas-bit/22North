import test from "node:test";
import assert from "node:assert/strict";
import { DEFAULT_AUTO, parseAuto, cartStage, runCartJob, runSummaryJob, runBackupJob, runReviewJob, isSundayIST, istDate, yesterdayIST, CAP, type Ctx, type CartRow, type CartStore, type ReviewRow, type Mail } from "../src/server/automations";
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
