"use client";
import { useEffect, useState } from "react";
import { ArrowLeft, Copy, ExternalLink, Package, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { inrPaise } from "../../lib/money";
import { plainError } from "./plain";
import type { Api } from "./AdminViews";
import type { ShopSettings } from "../../site/shop-settings";
import { skuOf } from "../../site/sku";
import Collections from "./Collections";
import Fragrances from "./Fragrances";
import Editor, { blank, slugOf, toData, toForm, type EditState, type Item, type Form } from "./ProductEditor";
import { ConfirmButton, DataTable, EmptyState, FilterBar, InlineStatus, SkeletonBar, SkeletonRows, StatusPill, type Col } from "./ui";

type Say = (t: string, bad?: boolean) => void;
const FALLBACK_IMG = "/assets/candle-22n.webp";
type Opt = { key: string; sku: string; productId: string; scent: number; scentName: string | null; pricePaise: number; onHand: number | null };
type StockSum = { tracked: number; low: number; out: number; options: number };
const LOW = 5;

const StockPill = ({ x }: { x?: StockSum }) => !x || !x.tracked ? <StatusPill tone="neutral" title="No count set yet, so it is never shown as sold out">No count yet</StatusPill>
  : x.out ? <StatusPill tone="bad">{x.out === x.options ? "Sold out" : `${x.out} sold out`}</StatusPill> : x.low ? <StatusPill tone="warn">{x.low} running low</StatusPill> : <StatusPill tone="ok">In stock</StatusPill>;

/** One price box that saves when you tap away. Changing a price is a full product save, so it uses the same data the editor sends. */
function PriceCell({ d, canEdit, onSave }: { d: Item; canEdit: boolean; onSave: (d: Item, rupees: number) => Promise<boolean> }) {
  const [v, setV] = useState(String(d.price)), [busy, setBusy] = useState(false);
  useEffect(() => setV(String(d.price)), [d.price]);
  const n = Number(v), valid = Number.isInteger(n) && n >= 1 && n <= 500000;
  const commit = async () => { if (!canEdit || busy || v === String(d.price)) return; if (!valid) { setV(String(d.price)); return; } setBusy(true); const ok = await onSave(d, n); setBusy(false); if (!ok) setV(String(d.price)); };
  return <label className="adp-price"><span aria-hidden="true">₹</span><input className="ad-in" type="number" inputMode="numeric" min={1} max={500000} value={v} disabled={!canEdit || busy} aria-label={`Price in rupees for ${d.name}`} aria-invalid={!valid} onChange={(e) => setV(e.target.value)} onBlur={commit} onKeyDown={(e) => { if (e.key === "Enter") (e.target as HTMLInputElement).blur(); if (e.key === "Escape") { setV(String(d.price)); (e.target as HTMLInputElement).blur(); } }} /></label>;
}

/** Price of one fragrance. Blank means it uses the product price. */
function OptPrice({ o, base, canEdit, onSave }: { o: Opt; base: number; canEdit: boolean; onSave: (r: number | null) => Promise<boolean> }) {
  const cur = o.pricePaise / 100, shown = cur === base ? "" : String(cur);
  const [v, setV] = useState(shown), [busy, setBusy] = useState(false);
  useEffect(() => setV(shown), [shown]);
  const commit = async () => {
    if (busy || v === shown) return;
    const n = Number(v), blank = v.trim() === "";
    if (!blank && !(Number.isInteger(n) && n >= 1 && n <= 500000)) { setV(shown); return; }
    setBusy(true); const ok = await onSave(blank ? null : n); setBusy(false); if (!ok) setV(shown);
  };
  return <label className="adp-price"><span aria-hidden="true">₹</span><input className="ad-in" type="number" inputMode="numeric" min={1} max={500000} placeholder={String(base)} value={v} disabled={!canEdit || busy} aria-label={`Price in rupees for ${o.scentName ?? "Standard"}`} onChange={(e) => setV(e.target.value)} onBlur={commit} onKeyDown={(e) => { if (e.key === "Enter") (e.target as HTMLInputElement).blur(); }} /></label>;
}

export default function Products({ api, say }: { api: Api; say: Say }) {
  const [items, setItems] = useState<Item[] | null>(null);
  const [canEdit, setCanEdit] = useState(true);
  const [edit, setEdit] = useState<EditState | null>(null);
  const [cfg, setCfg] = useState<ShopSettings | null>(null);
  const [q, setQ] = useState(""), [failed, setFailed] = useState(false);
  const [inv, setInv] = useState<Opt[]>([]);
  const [nav, setNav] = useState<{ g?: string; p?: string; page?: "frag" | "cols" }>({});
  const [stock, setStock] = useState<Record<string, StockSum>>({});
  const loadStock = () => api("/api/admin/inventory", { cache: "no-store" }).then((r) => {
    if (!r.ok) return;
    const m: Record<string, StockSum> = {};
    setInv(r.data.items);
    for (const i of r.data.items as Opt[]) {
      const x = (m[i.productId] ??= { tracked: 0, low: 0, out: 0, options: 0 });
      x.options++; if (i.onHand !== null) { x.tracked++; if (i.onHand === 0) x.out++; else if (i.onHand <= LOW) x.low++; }
    }
    setStock(m);
  });
  const load = () => api("/api/admin/settings").then((r) => { if (r.ok) setCfg(r.data.settings); else setFailed(true); });
  const loadProducts = () => api("/api/admin/products").then((r) => { if (r.ok) { setItems(r.data.items); setCanEdit(r.data.canEdit); } else { setFailed(true); say("Could not load products.", true); } });
  // Cost price per option (what one piece costs you). `saved` is what the server has, `draft` what is typed.
  const [cost, setCost] = useState<{ ready: boolean; saved: Record<string, string>; draft: Record<string, string> }>({ ready: true, saved: {}, draft: {} });
  const loadCosts = () => api("/api/admin/products/costs").then((r) => { if (r.ok) { const m: Record<string, string> = {}; for (const [k, v] of Object.entries(r.data.costs as Record<string, number>)) m[k] = String(v); setCost({ ready: r.data.ready, saved: m, draft: m }); } });
  async function saveCosts(keys: string[]) {
    const costs = keys.filter((k) => (cost.draft[k] ?? "") !== (cost.saved[k] ?? "")).map((k) => ({ key: k, rupees: (cost.draft[k] ?? "").trim() === "" ? null : Number(cost.draft[k]) }));
    if (costs.some((c) => c.rupees !== null && (!Number.isFinite(c.rupees) || c.rupees < 0))) return say("Cost prices must be numbers, like 120 or 85.50.", true);
    if (!costs.length) return say("Nothing to save.");
    const r = await api("/api/admin/products/costs", { method: "PUT", body: JSON.stringify({ costs }) });
    say(r.ok ? "Cost prices saved." : r.data?.error === "needs_update" ? "Cost prices need a one-time database update first (migration 0019)." : "Could not save the cost prices. Try again.", !r.ok);
    if (r.ok) loadCosts();
  }
  async function setStockFor(o: Opt, onHand: number) {
    const r = await api("/api/admin/inventory", { method: "PATCH", body: JSON.stringify({ key: o.key, onHand, reason: "Correction", expectedOnHand: o.onHand }) });
    say(r.ok ? "Stock saved." : plainError(r, "Could not save stock."), !r.ok); loadStock();
  }
  useEffect(() => { loadProducts(); load(); loadStock(); loadCosts(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  if (failed && (!items || !cfg)) return <EmptyState icon={Package} title="Products did not load" hint="Check your connection, then try again." action={<Button onClick={() => { setFailed(false); loadProducts(); load(); }}>Try again</Button>} />;
  if (!items || !cfg) return <div className="adp-sk" aria-busy="true" aria-label="Loading products"><div className="adp-sk-bar"><SkeletonBar w={260} h={40} /><SkeletonBar w={120} h={40} /></div><div className="adp-sk-chips">{[70, 90, 80, 100].map((w, i) => <SkeletonBar key={i} w={w} h={40} />)}</div><SkeletonRows rows={6} cols={5} /></div>;
  if (edit) return <Editor api={api} say={say} names={cfg.fragrances.map((x) => x.name)} collections={cfg.collections} nextId={Math.max(0, ...items.map((d) => Number(d.id.slice(1)))) + 1} state={edit} setState={setEdit} onDone={() => { setEdit(null); loadProducts(); loadStock(); }} />;

  async function toggle(d: Item) {
    const r = await api("/api/admin/products", { method: "PUT", body: JSON.stringify({ id: d.id, active: !d.active }) });
    say(r.ok ? (d.active ? `${d.name} is hidden from the shop.` : `${d.name} is showing in the shop. Live within a few minutes.`) : "Could not change that. Try again.", !r.ok); loadProducts();
  }
  async function remove(d: Item) {
    const r = await api("/api/admin/products", { method: "DELETE", body: JSON.stringify({ id: d.id }) });
    say(r.ok ? (d.source === "added" ? `${d.name} deleted.` : `${d.name} is back to the original.`) : "Could not do that. Try again.", !r.ok);
    if (r.ok) setNav({ g: d.type }); loadProducts();
  }
  async function setPrice(d: Item, rupees: number) {
    const r = await api("/api/admin/products", { method: "PUT", body: JSON.stringify({ id: d.id, data: toData({ ...toForm(d), price: String(rupees) }), active: d.active }) });
    say(r.ok ? `${d.name} is now ${inrPaise(rupees * 100)}. Live within a few minutes.` : "Could not change the price. Open the product to see what needs fixing.", !r.ok); loadProducts(); return r.ok;
  }
  async function setScentPrice(d: Item, scent: number, rupees: number | null) {
    const next: Record<number, number> = { ...(d.scentPrices ?? {}) };
    if (rupees === null || rupees === d.price) delete next[scent]; else next[scent] = rupees;
    const f = { ...toForm(d), scentPrices: Object.keys(next).length ? next : undefined };
    const r = await api("/api/admin/products", { method: "PUT", body: JSON.stringify({ id: d.id, data: toData(f), active: d.active }) });
    say(r.ok ? "Price saved. Live within a few minutes." : "Could not change the price. Open the product to see what needs fixing.", !r.ok); loadProducts(); return r.ok;
  }
  const cols = cfg.collections, skuFor = (d: Item) => skuOf(d, cols);
  const known = new Set(cols.map((c) => c.name)), counts: Record<string, number> = {};
  for (const d of items) counts[d.type] = (counts[d.type] ?? 0) + 1;
  const order = [...cols.map((c) => c.name), ...Object.keys(counts).filter((t) => !known.has(t))];
  const sum = (ds: Item[]): StockSum => ds.reduce((a, d) => { const x = stock[d.id]; if (x) { a.tracked += x.tracked; a.low += x.low; a.out += x.out; a.options += x.options; } return a; }, { tracked: 0, low: 0, out: 0, options: 0 });
  const range = (ds: Item[]) => { const ps = ds.flatMap((d) => { const o = inv.filter((i) => i.productId === d.id); return o.length ? o.map((i) => i.pricePaise) : [d.price * 100]; }); const a = Math.min(...ps), b = Math.max(...ps); return a === b ? inrPaise(a) : `${inrPaise(a)} to ${inrPaise(b)}`; };
  const newProduct = (type = ""): EditState => ({ id: null, slug: "", active: false, f: { ...blank(), type } });
  const addBtn = <Button disabled={!canEdit} onClick={() => setEdit(newProduct(nav.g ?? ""))}><Plus size={16} />Add product</Button>;
  const back = (label: string, to: typeof nav = {}) => <button type="button" className="adp-back" onClick={() => setNav(to)}><ArrowLeft size={16} aria-hidden="true" /> {label}</button>;
  const banner = !canEdit && <InlineStatus tone="warn" detail="You can look, but changes will not save until it is connected.">The database is not connected</InlineStatus>;
  const pd = nav.p ? items.find((d) => d.id === nav.p) : undefined;

  if (nav.page === "frag") return <div className="adp-sub">{back("All products")}<Fragrances key={JSON.stringify(cfg.fragrances)} api={api} say={say} settings={cfg} canEdit={canEdit} onSaved={(fr) => setCfg({ ...cfg, fragrances: fr })} /></div>;
  if (nav.page === "cols") return <div className="adp-sub">{back("All products")}<Collections key={JSON.stringify(cfg.collections)} api={api} say={say} settings={cfg} counts={counts} canEdit={canEdit} onSaved={(c) => setCfg({ ...cfg, collections: c })} /></div>;

  if (pd) {
    const opts = inv.filter((i) => i.productId === pd.id), fr = (n: string | null) => cfg.fragrances.find((x) => x.name === n);
    const changed = opts.some((o) => (cost.draft[o.key] ?? "") !== (cost.saved[o.key] ?? ""));
    const optCols: Col<Opt>[] = [
      { key: "o", header: "Option", primary: true, render: (o) => <span className="adp-opt-name"><i className="adp-sw" style={{ background: fr(o.scentName)?.color ?? "var(--border)" }} />{o.scentName ?? "Standard"}</span> },
      { key: "sku", header: "SKU", render: (o) => <code>{o.sku}</code> },
      { key: "p", header: "Price", num: true, actions: true, render: (o) => <OptPrice o={o} base={pd.price} canEdit={canEdit && pd.scents.length > 0} onSave={(r) => setScentPrice(pd, o.scent, r)} /> },
      { key: "c", header: "Cost to you", actions: true, render: (o) => <label className="adp-price"><span aria-hidden="true">₹</span><input className="ad-in" type="number" min={0} step="0.01" inputMode="decimal" placeholder="Not set" aria-label={`Cost price in rupees for ${o.scentName ?? "Standard"}`} disabled={!canEdit || !cost.ready} value={cost.draft[o.key] ?? ""} onChange={(e) => setCost({ ...cost, draft: { ...cost.draft, [o.key]: e.target.value } })} /></label> },
      { key: "s", header: "In stock", actions: true, render: (o) => <StockCell o={o} canEdit={canEdit} onSave={setStockFor} /> },
    ];
    return <div className="adp-sub">{back(`${pd.type}, all SKUs`, { g: pd.type })}{banner}
      <div className="adx-block adp-head">
        <img className="adp-thumb big" src={pd.cartImg || FALLBACK_IMG} alt="" />
        <div className="adp-pinfo"><h2>{pd.name}</h2><p>{pd.type} · {skuFor(pd)} · {inrPaise(pd.price * 100)}{pd.weightG ? ` · ${pd.weightG} g` : ""}</p>
          <div className="adp-pills">{pd.active ? <StatusPill tone="ok">Showing in the shop</StatusPill> : <StatusPill tone="neutral">Hidden from the shop</StatusPill>}<StockPill x={stock[pd.id]} />{!pd.weightG && <StatusPill tone="warn" title="The courier weight falls back to the default until you set this">No weight set</StatusPill>}</div></div>
        <div className="adp-acts">
          <Button disabled={!canEdit} onClick={() => setEdit({ id: pd.id, slug: pd.slug, active: pd.active, f: toForm(pd) })}><Pencil size={15} />Edit product</Button>
          <Button variant="outline" disabled={!canEdit} onClick={() => setEdit({ id: null, slug: slugOf(`${pd.name} copy`), active: false, f: { ...toForm(pd), name: `${pd.name} copy`, title: `${pd.name} copy`, sku: "" } })}><Copy size={15} />Duplicate</Button>
          {pd.active && <Button variant="outline" asChild><a href={`/products/${pd.slug}`} target="_blank" rel="noreferrer"><ExternalLink size={15} />View on the site</a></Button>}
          <Button variant="outline" disabled={!canEdit} onClick={() => toggle(pd)}>{pd.active ? "Hide from shop" : "Show in shop"}</Button>
          {pd.source !== "code" && <ConfirmButton danger disabled={!canEdit} message={pd.source === "added" ? `Delete ${pd.name}? Past orders keep their details.` : `Put ${pd.name} back to the original? Your edits to it will be lost.`} onConfirm={() => remove(pd)}><Trash2 size={15} />{pd.source === "added" ? "Delete" : "Reset to original"}</ConfirmButton>}
        </div></div>
      <div className="adx-block"><div className="adx-block-head"><h2>Options, cost and stock</h2><Button variant="outline" size="sm" onClick={() => setNav({ page: "frag" })}>Rename fragrances</Button></div>
        <DataTable<Opt> mobileCards rows={opts} rowKey={(o) => o.key} columns={optCols} empty={<EmptyState compact title="No options yet" hint="They appear once the product is saved." />} />
        <div className="adp-optfoot"><Button disabled={!canEdit || !cost.ready || !changed} onClick={() => saveCosts(opts.map((o) => o.key))}>Save cost prices</Button>{!cost.ready && <span className="adx-note">Cost prices need a one-time database update (migration 0019) before they can be saved.</span>}</div>
        <p className="adx-note">Cost to you is what one piece costs to make or buy, before GST. It only feeds the profit figures in Reports and customers never see it. Type a stock number and tap away to save it; the change is recorded as a correction. A piece with no count is never shown as sold out.</p></div></div>;
  }

  if (nav.g) {
    const gi = items.filter((d) => d.type === nav.g), byId = new Map(gi.map((d) => [d.id, d]));
    const gopts = gi.flatMap((d) => inv.filter((i) => i.productId === d.id));
    const changed = gopts.some((o) => (cost.draft[o.key] ?? "") !== (cost.saved[o.key] ?? "")), fr = (n: string | null) => cfg.fragrances.find((x) => x.name === n);
    const gcols: Col<Opt>[] = [
      { key: "o", header: "SKU option", primary: true, render: (o) => <span className="adp-opt-name"><i className="adp-sw" style={{ background: fr(o.scentName)?.color ?? "var(--border)" }} />{o.scentName ?? "Standard"}</span> },
      { key: "sku", header: "SKU", render: (o) => <code>{o.sku}</code> },
      { key: "l", header: "Listing", actions: true, render: (o) => <button type="button" className="adp-back" onClick={() => setNav({ g: nav.g, p: o.productId })}>{byId.get(o.productId)?.name}</button> },
      { key: "p", header: "Price", num: true, actions: true, render: (o) => { const d = byId.get(o.productId)!; return d.scents.length ? <OptPrice o={o} base={d.price} canEdit={canEdit} onSave={(r) => setScentPrice(d, o.scent, r)} /> : <PriceCell d={d} canEdit={canEdit} onSave={setPrice} />; } },
      { key: "c", header: "Cost to you", actions: true, render: (o) => <label className="adp-price"><span aria-hidden="true">₹</span><input className="ad-in" type="number" min={0} step="0.01" inputMode="decimal" placeholder="Not set" aria-label={`Cost price in rupees for ${o.sku}`} disabled={!canEdit || !cost.ready} value={cost.draft[o.key] ?? ""} onChange={(e) => setCost({ ...cost, draft: { ...cost.draft, [o.key]: e.target.value } })} /></label> },
      { key: "s", header: "In stock", actions: true, render: (o) => <StockCell o={o} canEdit={canEdit} onSave={setStockFor} /> },
    ];
    return <div className="adp-sub">{back("All products")}{banner}
      <div className="adx-block adp-head">
        <img className="adp-thumb big" src={gi[0]?.cartImg || FALLBACK_IMG} alt="" />
        <div className="adp-pinfo"><h2>{nav.g}</h2><p>{gopts.length} {gopts.length === 1 ? "SKU" : "SKUs"} · {range(gi)}</p>
          <div className="adp-pills"><StockPill x={sum(gi)} />{gi.every((d) => d.active) ? <StatusPill tone="ok">Showing in the shop</StatusPill> : gi.some((d) => d.active) ? <StatusPill tone="neutral">Some listings hidden</StatusPill> : <StatusPill tone="neutral">Hidden from the shop</StatusPill>}</div></div>
        <div className="adp-acts">{addBtn}<Button variant="outline" onClick={() => setNav({ g: nav.g, page: "frag" })}>Fragrances</Button></div></div>
      <div className="adx-block"><div className="adx-block-head"><h2>SKUs, price, cost and stock</h2></div>
        <DataTable<Opt> mobileCards rows={gopts} rowKey={(o) => o.key} columns={gcols} empty={<EmptyState compact title="No SKUs yet" hint="Add a listing to this product and its fragrances appear here." />} />
        <div className="adp-optfoot"><Button disabled={!canEdit || !cost.ready || !changed} onClick={() => saveCosts(gopts.map((o) => o.key))}>Save cost prices</Button>{!cost.ready && <span className="adx-note">Cost prices need a one-time database update (migration 0019) before they can be saved.</span>}</div>
        <p className="adx-note">Every SKU has its own price, cost and stock. Cost to you is what one piece costs to make or buy, before GST; it only feeds the profit figures in Reports and customers never see it. Type a stock number and tap away to save it. Open a listing (its name in the Listing column) to change its photos, description or visibility.</p></div></div>;
  }

  type Grp = { name: string; items: Item[] };
  const groups: Grp[] = order.map((n) => ({ name: n, items: items.filter((d) => d.type === n) })).filter((g) => g.items.length > 0 && (!q.trim() || `${g.name} ${g.items.map((d) => `${d.name} ${skuFor(d)}`).join(" ")}`.toLowerCase().includes(q.trim().toLowerCase())));
  const columns: Col<Grp>[] = [
    { key: "n", header: "Product", primary: true, render: (g) => <span className="adp-prod"><img className="adp-thumb" src={g.items[0].cartImg || FALLBACK_IMG} alt="" /><span><b>{g.name}</b><small>{inv.filter((i) => g.items.some((d) => d.id === i.productId)).length || g.items.length} SKUs</small></span></span> },
    { key: "p", header: "Price", num: true, render: (g) => range(g.items) },
    { key: "s", header: "Stock", render: (g) => <StockPill x={sum(g.items)} /> },
    { key: "v", header: "In the shop", render: (g) => g.items.every((d) => d.active) ? "Showing" : g.items.some((d) => d.active) ? "Partly showing" : "Hidden" },
  ];
  const clear = <Button variant="outline" onClick={() => setQ("")}>Show all products</Button>;
  return <div className="adp-list">{banner}
    <FilterBar search={{ value: q, onChange: setQ, placeholder: "Search by product, fragrance or SKU", label: "Search products" }}
      right={<><Button variant="outline" onClick={() => setNav({ page: "cols" })}>Collections</Button><Button variant="outline" onClick={() => setNav({ page: "frag" })}>Fragrances</Button>{addBtn}</>} />
    <DataTable<Grp> mobileCards rows={groups} rowKey={(g) => g.name} columns={columns} onRowClick={(g) => setNav({ g: g.name })} rowLabel={(g) => `Open ${g.name}`}
      empty={items.length === 0 ? <EmptyState icon={Package} title="No products yet" hint="Add your first piece with a photo and a price, and it can be on the site within minutes." action={addBtn} />
        : <EmptyState icon={Search} title="Nothing matches" hint={`No product matches "${q.trim()}".`} action={clear} />} />
    {groups.length > 0 && <p className="adx-note">Tap a product to see its SKUs. Each fragrance is a SKU with its own price, cost and stock. {groups.length} {groups.length === 1 ? "product" : "products"} in all.</p>}
  </div>;
}

/** A stock count that saves when you tap away, using the same safe write as the Stock screen. */
function StockCell({ o, canEdit, onSave }: { o: Opt; canEdit: boolean; onSave: (o: Opt, n: number) => Promise<void> }) {
  const [v, setV] = useState(o.onHand === null ? "" : String(o.onHand)), [busy, setBusy] = useState(false);
  useEffect(() => setV(o.onHand === null ? "" : String(o.onHand)), [o.onHand]);
  const commit = async () => { if (busy || v === "" || v === String(o.onHand)) return; const n = Number(v); if (!Number.isInteger(n) || n < 0) { setV(o.onHand === null ? "" : String(o.onHand)); return; } setBusy(true); await onSave(o, n); setBusy(false); };
  return <span className="adp-stockcell"><input className="ad-in" type="number" inputMode="numeric" min={0} placeholder="Set" value={v} disabled={!canEdit || busy} aria-label={`Stock for ${o.scentName ?? "Standard"}`} onChange={(e) => setV(e.target.value)} onBlur={commit} onKeyDown={(e) => { if (e.key === "Enter") (e.target as HTMLInputElement).blur(); }} />
    {o.onHand === 0 ? <StatusPill tone="bad">Sold out</StatusPill> : o.onHand !== null && o.onHand <= LOW ? <StatusPill tone="warn">Low</StatusPill> : null}</span>;
}
export type { Form };
