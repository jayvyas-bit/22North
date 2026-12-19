import { ProductData, Slug, type ProductDataIn } from "../site/product-schema";
import { SKU_RE, variantSku } from "../site/sku";

// Pure CSV logic for the product import / export screen. No database access here, so it can be unit tested.
// Money in the file is rupees; the database keeps paise for costs and whole rupees for product prices.

export const COLUMNS = ["slug", "name", "collection", "sku", "option_key", "option", "price_rupees", "stock", "cost_rupees", "hsn", "status"] as const;
export const STOCK_COLUMNS = ["sku", "option_key", "quantity"] as const;
export const MAX_ROWS = 1000;
export const MAX_STOCK = 100000;

// ---------- CSV reading and writing ----------

/** Reads CSV text: UTF-8 BOM, quoted cells, commas and line breaks inside quotes, "" for a quote, CRLF or LF. Fully blank lines are dropped. */
export function parseCsv(input: string): string[][] {
  const s = input.replace(/^﻿/, "");
  const rows: string[][] = [];
  let row: string[] = [], cell = "", quoted = false, started = false;
  const endRow = () => { row.push(cell); cell = ""; started = false; if (row.some((c) => c.trim() !== "")) rows.push(row); row = []; };
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (quoted) {
      if (ch === '"') { if (s[i + 1] === '"') { cell += '"'; i++; } else quoted = false; } else cell += ch;
    } else if (ch === '"' && cell === "" ) { quoted = true; started = true; }
    else if (ch === ",") { row.push(cell); cell = ""; started = true; }
    else if (ch === "\r") { if (s[i + 1] === "\n") i++; endRow(); }
    else if (ch === "\n") endRow();
    else { cell += ch; started = true; }
  }
  if (started || cell !== "" || row.length) endRow();
  return rows;
}

// A cell that starts with = + - @ is read as a formula by Excel and Sheets, so the export prefixes an apostrophe; the import removes it again.
const cell = (c: unknown) => { let v = String(c ?? ""); if (/^[=+\-@\t\r]/.test(v)) v = "'" + v; return `"${v.replace(/"/g, '""')}"`; };
const unsafe = (v: string) => v.replace(/^'(?=[=+\-@])/, "");
export const toCsv = (rows: unknown[][]) => "﻿" + rows.map((r) => r.map(cell).join(",")).join("\r\n") + "\r\n";

/** Rupees as typed by a person ("₹1,299", "Rs. 450.50", " 450 ") to paise, or null if it is not a plain amount. */
export function parseRupees(raw: string): number | null {
  const t = raw.replace(/[₹\s,]/g, "").replace(/^(rs\.?|inr)/i, "").replace(/\/-$/, "");
  const m = /^(\d{1,9})(?:\.(\d{1,2}))?$/.exec(t);
  return m ? Number(m[1]) * 100 + Number((m[2] ?? "").padEnd(2, "0") || 0) : null;
}
export const rupeesText = (paise: number) => (paise % 100 ? (paise / 100).toFixed(2) : String(paise / 100));

const ALIAS: Record<string, string> = {
  handle: "slug", product: "name", product_name: "name", title: "name", type: "collection", category: "collection",
  variant_sku: "sku", key: "option_key", option_name: "option", scent: "option", fragrance: "option",
  price: "price_rupees", price_inr: "price_rupees", price_rs: "price_rupees", cost: "cost_rupees", cost_price: "cost_rupees", cost_inr: "cost_rupees",
  qty: "stock", on_hand: "stock", stock_quantity: "stock", active: "status", visibility: "status", hsn_code: "hsn",
};
const norm = (h: string) => { const k = h.toLowerCase().replace(/[₹()]/g, " ").replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, ""); return ALIAS[k] ?? k; };

export type Table = { rows: Record<string, string>[]; error?: string };
/** Turns CSV text into rows keyed by column name. `need` lists columns of which at least one set must be present. */
export function readTable(text: string, need: string[][]): Table {
  const all = parseCsv(text);
  if (!all.length) return { rows: [], error: "The file is empty." };
  const head = all[0].map(norm);
  const ok = need.some((set) => set.every((c) => head.includes(c)));
  if (!ok) return { rows: [], error: "The first row must be the column names. Use the template: it shows the columns this screen needs." };
  if (all.length - 1 > MAX_ROWS) return { rows: [], error: `Too many rows (${all.length - 1}). Split the file into batches of ${MAX_ROWS} or fewer.` };
  return { rows: all.slice(1).map((r) => Object.fromEntries(head.map((h, i) => [h, unsafe((r[i] ?? "").trim())]))) };
}

// ---------- what the database holds, as the planner sees it ----------

export type PlanProduct = { id: string; slug: string; name: string; type: string; sku: string; price: number; active: boolean; scents: number[] };
export type Ctx = {
  products: PlanProduct[]; fragrances: string[]; collections: string[];
  stock: Map<string, number>;          // line_key -> on hand (missing = not tracked)
  costs: Map<string, number> | null;   // line_key -> paise; null when the cost table does not exist yet
};
export type Option = { key: string; sku: string; name: string; scent: number | null };
export const optionsOf = (p: PlanProduct, fragrances: string[]): Option[] =>
  p.scents.length ? p.scents.map((sc) => ({ key: `${p.id}-${sc}-0`, sku: variantSku(p.sku, sc), name: fragrances[sc] ?? `Scent ${sc}`, scent: sc })) : [{ key: `${p.id}-0-0`, sku: p.sku, name: "Standard", scent: null }];

export type Op =
  | { kind: "product"; id: string; label: string; price?: number; active?: boolean }
  | { kind: "stock"; key: string; label: string; onHand: number | null }
  | { kind: "cost"; key: string; label: string; paise: number }
  | { kind: "create"; slug: string; label: string; data: ProductDataIn; options: { scent: number; stock?: number | null; costPaise?: number }[] };
export type RowResult = { line: number; slug: string; option: string; action: "create" | "update" | "skip" | "error"; notes: string[]; errors: string[] };
export type Plan = { rows: RowResult[]; ops: Op[]; counts: { create: number; update: number; skip: number; error: number } };

const lc = (s: string) => s.trim().toLowerCase();
const yes = new Set(["active", "visible", "live", "on", "yes", "shown", "show", "published"]), no = new Set(["hidden", "draft", "off", "inactive", "no", "hide"]);
const untracked = new Set(["-", "untracked", "unlimited", "made to order", "made-to-order", "none"]);
export const statusText = (active: boolean) => (active ? "active" : "hidden");

function parseStock(v: string): { v?: number | null; err?: string } {
  if (v === "") return {};
  if (untracked.has(lc(v))) return { v: null };
  if (!/^\d{1,6}$/.test(v.replace(/,/g, ""))) return { err: `Stock "${v}" is not a whole number (use 0 or more, or "untracked").` };
  const n = Number(v.replace(/,/g, ""));
  return n > MAX_STOCK ? { err: `Stock ${n} is above ${MAX_STOCK}.` } : { v: n };
}

const PLACE_IMG = "/assets/candle-22n.webp", TBD = "To be written";
/** A hidden draft product from a spreadsheet row. The owner finishes photos and wording in Products. Throws if it would not pass the product rules. */
export function draftProduct(d: { name: string; type: string; price: number; sku?: string; scents: number[] }): ProductDataIn {
  const name = d.name.slice(0, 60);
  return ProductData.parse({
    ...(d.sku ? { sku: d.sku } : {}), name, title: name, type: d.type, tagline: TBD, note: TBD, burnLabel: TBD, price: d.price, size: TBD, scents: d.scents,
    gallery: [{ src: PLACE_IMG, alt: name, label: "Photo" }], cartImg: PLACE_IMG, editorial: PLACE_IMG, editorialAlt: name,
    specs: [["Size", TBD]], story: [TBD, ""], notesLabel: "Notes", notes: d.scents.length ? Object.fromEntries(d.scents.map((s) => [String(s), TBD])) : TBD, burn: ["How to burn", TBD], care: ["Care", TBD], rituals: [],
  });
}

const blankPlan = (rows: RowResult[], ops: Op[]): Plan => ({ rows, ops, counts: { create: rows.filter((r) => r.action === "create").length, update: rows.filter((r) => r.action === "update").length, skip: rows.filter((r) => r.action === "skip").length, error: rows.filter((r) => r.action === "error").length } });

/** Decides, row by row, what a product file would do. Never deletes anything. */
export function planImport(table: Record<string, string>[], ctx: Ctx): Plan {
  const bySlug = new Map(ctx.products.map((p) => [p.slug, p]));
  const results: RowResult[] = [], ops: Op[] = [];
  const productOp = new Map<string, Extract<Op, { kind: "product" }>>();
  const seenKey = new Set<string>(), seenSku = new Set(ctx.products.flatMap((p) => optionsOf(p, ctx.fragrances).map((o) => o.sku.toLowerCase())));
  const fileSkus = new Set<string>();
  // Per product, the price and status every row asks for must agree.
  const askPrice = new Map<string, Set<number>>(), askStatus = new Map<string, Set<boolean>>();
  for (const r of table) {
    const slug = lc(r.slug ?? ""), pr = parseRupees(r.price_rupees ?? ""), st = lc(r.status ?? "");
    if (r.price_rupees && pr !== null) (askPrice.get(slug) ?? askPrice.set(slug, new Set()).get(slug)!).add(pr);
    if (yes.has(st) || no.has(st)) (askStatus.get(slug) ?? askStatus.set(slug, new Set()).get(slug)!).add(yes.has(st));
  }
  const newGroups = new Map<string, { first: number; rows: { line: number; r: Record<string, string> }[] }>();

  table.forEach((r, i) => {
    const line = i + 2, slug = lc(r.slug ?? ""), errors: string[] = [], notes: string[] = [];
    const res: RowResult = { line, slug, option: r.option || r.option_key || "", action: "skip", notes, errors };
    results.push(res);
    if (!slug) { errors.push("Missing slug (the product's web address name, like morning-sandal)."); }
    else if (!Slug.safeParse(slug).success) errors.push(`Slug "${slug}" can only use lowercase letters, numbers and dashes.`);
    let paise: number | null = null;
    if (r.price_rupees) { paise = parseRupees(r.price_rupees); if (paise === null) errors.push(`Price "${r.price_rupees}" is not a number.`); else if (paise % 100) errors.push("Prices are whole rupees (no paise)."); else if (paise < 100 || paise > 50000000) errors.push("Price must be between ₹1 and ₹5,00,000."); }
    let active: boolean | undefined;
    if (r.status) { const s = lc(r.status); if (yes.has(s)) active = true; else if (no.has(s)) active = false; else errors.push(`Status "${r.status}" should be active or hidden.`); }
    const sk = parseStock(r.stock ?? ""); if (sk.err) errors.push(sk.err);
    let cost: number | undefined;
    if (r.cost_rupees) { const c = parseRupees(r.cost_rupees); if (c === null || c > 100000000) errors.push(`Cost "${r.cost_rupees}" is not an amount.`); else cost = c; }
    if (errors.length) { res.action = "error"; return; }
    if (paise !== null && (askPrice.get(slug)?.size ?? 0) > 1) { errors.push("This product has different prices on different rows. A product has one price; make them match."); res.action = "error"; return; }
    if (active !== undefined && (askStatus.get(slug)?.size ?? 0) > 1) { errors.push("This product has different statuses on different rows."); res.action = "error"; return; }

    const p = bySlug.get(slug);
    if (!p) { (newGroups.get(slug) ?? newGroups.set(slug, { first: i, rows: [] }).get(slug)!).rows.push({ line, r }); res.action = "create"; return; }

    // ----- existing product -----
    const opts = optionsOf(p, ctx.fragrances);
    let opt: Option | undefined;
    if (r.option_key) { opt = opts.find((o) => o.key === r.option_key.trim()); if (!opt) { errors.push(`Option key "${r.option_key}" does not belong to ${slug}.`); res.action = "error"; return; } }
    else if (opts.length === 1) opt = opts[0];
    else if (r.option) { opt = opts.find((o) => lc(o.name) === lc(r.option)); if (!opt) { errors.push(`"${r.option}" is not an option of ${slug}.`); res.action = "error"; return; } }
    if (!opt && (sk.v !== undefined || cost !== undefined)) { errors.push("Say which option this row is for (fill option_key or option)."); res.action = "error"; return; }
    if (opt) { if (seenKey.has(opt.key)) { errors.push("This option appears twice in the file."); res.action = "error"; return; } seenKey.add(opt.key); res.option = opt.name; }

    const po = productOp.get(p.id) ?? { kind: "product" as const, id: p.id, label: p.name };
    if (paise !== null && paise / 100 !== p.price && po.price === undefined) { po.price = paise / 100; notes.push(`price ₹${p.price} to ₹${paise / 100}`); productOp.set(p.id, po); }
    else if (paise !== null && paise / 100 !== p.price) notes.push(`price ₹${p.price} to ₹${paise / 100}`);
    if (active !== undefined && active !== p.active && po.active === undefined) { po.active = active; notes.push(`${statusText(p.active)} to ${statusText(active)}`); productOp.set(p.id, po); }
    else if (active !== undefined && active !== p.active) notes.push(`${statusText(p.active)} to ${statusText(active)}`);
    if (opt && sk.v !== undefined) { const now = ctx.stock.has(opt.key) ? ctx.stock.get(opt.key)! : null; if (now !== sk.v) { ops.push({ kind: "stock", key: opt.key, label: `${p.name} · ${opt.name}`, onHand: sk.v }); notes.push(`stock ${now ?? "untracked"} to ${sk.v ?? "untracked"}`); } }
    if (opt && cost !== undefined) {
      if (!ctx.costs) { notes.push("cost skipped (cost prices are not set up yet)"); }
      else if (ctx.costs.get(opt.key) !== cost) { ops.push({ kind: "cost", key: opt.key, label: `${p.name} · ${opt.name}`, paise: cost }); notes.push(`cost ₹${rupeesText(ctx.costs.get(opt.key) ?? 0)} to ₹${rupeesText(cost)}`); }
    }
    res.action = notes.some((n) => !n.startsWith("cost skipped")) ? "update" : "skip";
  });
  ops.unshift(...productOp.values());

  // ----- new products: rows sharing a slug are the options of one product -----
  for (const [slug, g] of newGroups) {
    const mark = (msg: string) => { for (const x of g.rows) { const res = results.find((q) => q.line === x.line)!; res.action = "error"; res.errors.push(msg); } };
    const f = g.rows[0].r;
    const name = f.name, type = ctx.collections.find((c) => lc(c) === lc(f.collection ?? ""));
    const priceP = parseRupees(f.price_rupees ?? "");
    if (!name) { mark("New product: fill in the name."); continue; }
    if (!type) { mark(`New product: collection must be one of ${ctx.collections.join(", ")}.`); continue; }
    if (priceP === null) { mark("New product: fill in the price in rupees."); continue; }
    const sku = f.sku ? f.sku.toUpperCase() : undefined;
    if (sku && (!SKU_RE.test(sku) || fileSkus.has(sku) || seenSku.has(sku.toLowerCase()))) { mark(`SKU "${sku}" is not allowed or is already used.`); continue; }
    if (sku) fileSkus.add(sku);
    const named = g.rows.filter((x) => x.r.option && lc(x.r.option) !== "standard");
    const scents: number[] = [], options: Extract<Op, { kind: "create" }>["options"] = [];
    let bad = false;
    if (named.length && named.length !== g.rows.length) { mark("New product: either every row has an option (a fragrance name) or none does."); continue; }
    for (const x of g.rows) {
      const sc = named.length ? ctx.fragrances.findIndex((fr) => lc(fr) === lc(x.r.option)) : 0;
      if (named.length && (sc < 0 || scents.includes(sc))) { mark(`Option "${x.r.option}" must be one of the fragrance names (${ctx.fragrances.join(", ")}), once each.`); bad = true; break; }
      if (named.length) scents.push(sc);
      const s = parseStock(x.r.stock ?? ""), c = x.r.cost_rupees ? parseRupees(x.r.cost_rupees) : undefined;
      options.push({ scent: sc, ...(s.v !== undefined ? { stock: s.v } : {}), ...(c != null && ctx.costs ? { costPaise: c } : {}) });
    }
    if (bad) continue;
    if (scents.length > 5) { mark("A product can have at most 5 options."); continue; }
    try {
      const data = draftProduct({ name, type, price: priceP / 100, sku, scents });
      ops.push({ kind: "create", slug, label: name, data, options });
      for (const x of g.rows) { const res = results.find((q) => q.line === x.line)!; res.notes.push("new product, saved as hidden so you can add photos and wording first"); }
    } catch (e) { mark("New product is not valid: " + ((e as { issues?: { message: string; path: unknown[] }[] }).issues?.[0]?.path.join(".") ?? "check the values")); }
  }
  return blankPlan(results, ops);
}

/** Stock-only file: one row per option, by SKU or option key, with the counted quantity. */
export function planStock(table: Record<string, string>[], ctx: Ctx): Plan {
  const opts = ctx.products.flatMap((p) => optionsOf(p, ctx.fragrances).map((o) => ({ ...o, label: `${p.name} · ${o.name}` })));
  const byKey = new Map(opts.map((o) => [o.key, o])), bySku = new Map(opts.map((o) => [o.sku.toLowerCase(), o]));
  const results: RowResult[] = [], ops: Op[] = [], seen = new Set<string>();
  table.forEach((r, i) => {
    const line = i + 2, errors: string[] = [], notes: string[] = [];
    const o = r.option_key ? byKey.get(r.option_key.trim()) : r.sku ? bySku.get(lc(r.sku)) : undefined;
    const res: RowResult = { line, slug: r.sku || r.option_key || "", option: o?.label ?? "", action: "skip", notes, errors };
    results.push(res);
    if (!r.sku && !r.option_key) errors.push("Fill in the SKU or the option key.");
    else if (!o) errors.push(`No product option matches "${r.option_key || r.sku}".`);
    const q = r.quantity ?? r.stock ?? "", s = parseStock(q);
    if (q === "") errors.push("Quantity is empty."); else if (s.err) errors.push(s.err.replace("Stock", "Quantity"));
    if (o && seen.has(o.key)) errors.push("This option appears twice in the file."); else if (o) seen.add(o.key);
    if (errors.length || !o) { res.action = "error"; return; }
    const now = ctx.stock.has(o.key) ? ctx.stock.get(o.key)! : null;
    if (now === s.v) return;
    ops.push({ kind: "stock", key: o.key, label: o.label, onHand: s.v as number | null });
    notes.push(`stock ${now ?? "untracked"} to ${s.v ?? "untracked"}`); res.action = "update";
  });
  return blankPlan(results, ops);
}

// ---------- export and templates ----------

export type ExportProduct = PlanProduct & { hsn: string };
export function exportRows(ctx: Ctx, hsn: (name: string) => string): string[][] {
  const out: string[][] = [[...COLUMNS]];
  for (const p of ctx.products) for (const o of optionsOf(p, ctx.fragrances)) {
    const c = ctx.costs?.get(o.key);
    out.push([p.slug, p.name, p.type, o.sku, o.key, o.name, String(p.price), ctx.stock.has(o.key) ? String(ctx.stock.get(o.key)) : "untracked", c === undefined ? "" : rupeesText(c), hsn(p.name), statusText(p.active)]);
  }
  return out;
}
export const importTemplate = () => toCsv([[...COLUMNS], ["morning-sandal", "Morning Sandal", "Incense", "INC-001", "p1-0-0", "Standard", "450", "25", "120", "3307", "active"], ["my-new-candle", "My New Candle", "Candles", "", "", "Standard", "799", "10", "250", "", "hidden"]]);
export const stockTemplate = () => toCsv([[...STOCK_COLUMNS], ["INC-001", "", "25"], ["", "p2-1-0", "untracked"]]);
