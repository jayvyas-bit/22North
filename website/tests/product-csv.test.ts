import { test } from "node:test";
import assert from "node:assert/strict";
import { parseCsv, parseRupees, readTable, planImport, planStock, exportRows, toCsv, importTemplate, draftProduct, type Ctx } from "../src/server/product-csv";
import { resolveContent, overridesOf, DEFAULT_CONTENT, applyPolicy } from "../src/site/content-schema";
import { INFO } from "../src/site/info-pages";

const ctx = (): Ctx => ({
  products: [
    { id: "p1", slug: "morning-sandal", name: "Morning Sandal", type: "Incense", sku: "INC-001", price: 450, active: true, scents: [] },
    { id: "p2", slug: "stone-candle", name: "Stone Candle", type: "Candles", sku: "CAN-002", price: 950, active: true, scents: [0, 2] },
  ],
  fragrances: ["Sandalwood", "The White Hour", "Oud", "The Temple", "Vetiver"], collections: ["Candles", "Incense", "Dhoop"],
  stock: new Map([["p1-0-0", 10], ["p2-0-0", 5]]), costs: new Map([["p1-0-0", 12000]]),
});
const run = (csv: string, c = ctx()) => planImport(readTable(csv, [["slug"]]).rows, c);

test("csv: BOM, quotes, commas, doubled quotes, line breaks in cells, CRLF", () => {
  const r = parseCsv('﻿a,b,c\r\n"x, y","say ""hi""","line1\nline2"\r\n\r\n1,2,3');
  assert.deepEqual(r, [["a", "b", "c"], ["x, y", 'say "hi"', "line1\nline2"], ["1", "2", "3"]]);
  assert.deepEqual(parseCsv("a,,\nb"), [["a", "", ""], ["b"]]);
});
test("rupees: symbols, Indian grouping, decimals, junk", () => {
  assert.equal(parseRupees("₹1,299"), 129900);
  assert.equal(parseRupees(" Rs. 450.5 "), 45050);
  assert.equal(parseRupees("1,23,456.00"), 12345600);
  assert.equal(parseRupees("INR 99"), 9900);
  for (const bad of ["", "abc", "-5", "12.345", "1e3"]) assert.equal(parseRupees(bad), null, bad);
});
test("export then import is a no-op, and the template reads back", () => {
  const c = ctx(), csv = toCsv(exportRows(c, () => "3307"));
  const p = run(csv, c);
  assert.equal(p.counts.error, 0); assert.equal(p.ops.length, 0); assert.equal(p.counts.skip, 3);
  assert.equal(readTable(importTemplate(), [["slug"]]).error, undefined);
});
test("updates price, status, stock and cost; rupees in file, whole rupees for price", () => {
  const p = run("slug,option_key,price,status,stock,cost\nmorning-sandal,p1-0-0,₹500,hidden,12,₹130.50");
  assert.equal(p.rows[0].action, "update");
  assert.deepEqual(p.ops.map((o) => o.kind), ["product", "stock", "cost"]);
  const prod = p.ops[0] as { price: number; active: boolean }; assert.equal(prod.price, 500); assert.equal(prod.active, false);
  assert.equal((p.ops[2] as { paise: number }).paise, 13050);
});
test("bad rows are errors with a reason, never silently applied", () => {
  const p = run("slug,price_rupees,stock\nmorning-sandal,abc,1\nmorning-sandal,450.50,1\nstone-candle,500,5\nstone-candle,500,-1\nnope,10,");
  assert.equal(p.rows[0].action, "error"); assert.match(p.rows[0].errors[0], /not a number/);
  assert.match(p.rows[1].errors[0], /whole rupees/);
  assert.match(p.rows[2].errors[0], /which option/);
  assert.match(p.rows[3].errors[0], /whole number/);
  assert.equal(p.ops.length, 0);
});
test("one product, one price: conflicting rows both error", () => {
  const p = run("slug,option_key,price_rupees\nstone-candle,p2-0-0,900\nstone-candle,p2-2-0,950");
  assert.deepEqual(p.rows.map((r) => r.action), ["error", "error"]);
});
test("option key from another product is refused; untracked stock; duplicate option", () => {
  const p = run("slug,option_key,stock\nmorning-sandal,p2-0-0,1\nstone-candle,p2-0-0,untracked\nstone-candle,p2-0-0,3");
  assert.equal(p.rows[0].action, "error");
  assert.equal(p.rows[1].action, "update"); assert.equal((p.ops[0] as { onHand: null }).onHand, null);
  assert.match(p.rows[2].errors[0], /twice/);
});
test("missing cost table: cost is skipped with a note, not an error", () => {
  const c = ctx(); c.costs = null;
  const p = run("slug,option_key,cost_rupees\nmorning-sandal,p1-0-0,99", c);
  assert.equal(p.counts.error, 0); assert.equal(p.ops.length, 0); assert.equal(p.rows[0].action, "skip");
});
test("new products: grouped options, saved hidden-ready draft, collection and fragrance names checked", () => {
  const p = run("slug,name,collection,option,price_rupees,stock\nnew-oud,New Oud,candles,Oud,799,4\nnew-oud,New Oud,candles,Vetiver,799,6\nplain,Plain,Incense,,120,\nbad,Bad,Nope,,10,");
  assert.deepEqual(p.rows.map((r) => r.action), ["create", "create", "create", "error"]);
  const [a, b] = p.ops as { kind: string; data: { scents: number[]; price: number }; options: unknown[] }[];
  assert.deepEqual(a.data.scents, [2, 4]); assert.equal(a.data.price, 799); assert.equal(a.options.length, 2); assert.deepEqual(b.data.scents, []);
  assert.throws(() => draftProduct({ name: "x", type: "Candles", price: 0, scents: [] }));
});
test("import never deletes: products missing from the file are untouched", () => {
  const p = run("slug,price_rupees\nmorning-sandal,450");
  assert.equal(p.ops.length, 0); assert.equal(p.rows.length, 1);
});
test("stock file: by sku or key, skips unchanged, flags unknown", () => {
  const rows = readTable("SKU,Option Key,Quantity\nINC-001,,20\n,p2-2-0,7\nCAN-002-F1,,5\nNOPE,,1\nINC-001,,\n", [["quantity", "sku"]]).rows;
  const p = planStock(rows, ctx());
  assert.deepEqual(p.rows.map((r) => r.action), ["update", "update", "skip", "error", "error"]);
  assert.equal(p.ops.length, 2);
});
test("formula-looking cells survive a round trip", () => {
  const t = readTable(toCsv([["slug", "name"], ["a", "=SUM(1)"]]), [["slug"]]);
  assert.equal(t.rows[0].name, "=SUM(1)");
});

test("content: defaults, bad sections ignored, only changes are stored", () => {
  assert.deepEqual(resolveContent(null), DEFAULT_CONTENT);
  assert.deepEqual(resolveContent({ hero: { headline: "", subline: "x" }, faq: "nope" }), DEFAULT_CONTENT);
  const full = resolveContent({ hero: { headline: "Hello", subline: "There" } });
  assert.equal(full.hero.headline, "Hello");
  assert.deepEqual(overridesOf(full), { hero: { headline: "Hello", subline: "There" } });
  assert.deepEqual(overridesOf(DEFAULT_CONTENT), {});
});
test("content: policy text override keeps title and facts, splits paragraphs", () => {
  const i = INFO[0], c = resolveContent({ policies: { [i.slug]: { intro: "New intro", sections: [{ h: "H", p: "one\n\ntwo" }] } } });
  const out = applyPolicy(i, c);
  assert.equal(out.title, i.title); assert.deepEqual(out.facts, i.facts); assert.deepEqual(out.sections, [{ h: "H", p: ["one", "two"] }]);
  assert.deepEqual(applyPolicy(i, DEFAULT_CONTENT).sections, i.sections);
});
