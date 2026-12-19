"use client";
import { Ic, Hint } from "./Icons";
import { useEffect, useState } from "react";
import { inrPaise } from "../../lib/money";
import type { Api } from "./AdminViews";
import type { ProductDataIn } from "../../site/product-schema";
import type { Collection, ShopSettings } from "../../site/shop-settings";
import { defaultSku, skuOf } from "../../site/sku";
import Collections from "./Collections";
import Fragrances from "./Fragrances";

type Say = (t: string, bad?: boolean) => void;
type Item = ProductDataIn & { id: string; slug: string; active: boolean; source: "code" | "edited" | "added"; notes: string | Record<number, string> };
type Form = Omit<ProductDataIn, "notes" | "price" | "story" | "weightG" | "sku"> & { sku: string; price: string; weightG: string; story: [string, string]; notes: Record<string, string>; single: string };
const RITUALS = ["Morning", "Evening", "Gifting"] as const;
const SOURCE = { code: "Original", edited: "Edited", added: "Added" } as const;
const slugOf = (n: string) => n.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60);
const FALLBACK_IMG = "/assets/candle-22n.webp";

const blank = (): Form => ({
  sku: "", name: "", title: "", type: "", tagline: "", note: "", burnLabel: "", price: "", size: "", weightG: "", scents: [], gallery: [], cartImg: "", editorial: "", editorialAlt: "",
  specs: [["", ""]], story: ["", ""], notesLabel: "Notes", notes: {}, single: "", burn: ["How to burn", ""], care: ["Care", ""], rituals: [],
});
function toForm(d: Item): Form {
  const { id: _i, slug: _s, active: _a, source: _o, notes, price, ...rest } = d as Item & { sort?: number };
  delete (rest as { sort?: number }).sort;
  const rec: Record<string, string> = {};
  if (typeof notes === "string") d.scents.forEach((s) => (rec[s] = notes)); else for (const [k, v] of Object.entries(notes)) rec[k] = v;
  return { ...rest, sku: (d as { sku?: string }).sku ?? "", price: String(price), weightG: String((d as { weightG?: number }).weightG ?? ""), notes: rec, single: typeof notes === "string" ? notes : "" } as Form;
}
function toData(f: Form): unknown {
  const { single, notes, price, ...rest } = f;
  const out: Record<string, unknown> = { ...rest, price: Number(price), weightG: f.weightG.trim() ? Number(f.weightG) : undefined, notes: f.scents.length ? Object.fromEntries(f.scents.map((s) => [s, (notes[s] ?? "").trim()])) : single.trim() };
  if (f.sku.trim()) out.sku = f.sku.trim().toUpperCase(); else delete out.sku;
  if (!out.tag) delete out.tag;
  if (!out.colour) delete out.colour;
  if (!out.cartContain) delete out.cartContain;
  out.gallery = f.gallery.map((g) => (g.contain ? g : { src: g.src, alt: g.alt, label: g.label }));
  out.specs = f.specs.filter((s) => s[0].trim() || s[1].trim());
  return out;
}

// Shrink big phone photos before upload: 1600px on the long side, WebP.
async function shrink(file: File): Promise<File> {
  try {
    const bmp = await createImageBitmap(file);
    const k = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
    const c = document.createElement("canvas");
    c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
    c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
    const blob: Blob | null = await new Promise((r) => c.toBlob(r, "image/webp", 0.86));
    if (blob && blob.size < file.size) return new File([blob], "photo.webp", { type: "image/webp" });
  } catch { /* use the original */ }
  return file;
}

export default function Products({ api, say }: { api: Api; say: Say }) {
  const [items, setItems] = useState<Item[] | null>(null);
  const [canEdit, setCanEdit] = useState(true);
  const [edit, setEdit] = useState<{ id: string | null; slug: string; active: boolean; f: Form } | null>(null);
  const [cfg, setCfg] = useState<ShopSettings | null>(null);
  const [q, setQ] = useState("");
  const [inv, setInv] = useState<{ key: string; sku: string; productId: string; scent: number; scentName: string | null; pricePaise: number; onHand: number | null }[]>([]);
  const [nav, setNav] = useState<{ c?: string; p?: string; page?: "frag" | "cols" }>({});
  const [stock, setStock] = useState<Record<string, { tracked: number; low: number; out: number; options: number }>>({});
  const loadStock = () => api("/api/admin/inventory").then((r) => {
    if (!r.ok) return;
    const m: typeof stock = {};
    setInv(r.data.items);
    for (const i of r.data.items as { key: string; productId: string; onHand: number | null }[]) {
      const id = i.productId, x = (m[id] ??= { tracked: 0, low: 0, out: 0, options: 0 });
      x.options++; if (i.onHand !== null) { x.tracked++; if (i.onHand === 0) x.out++; else if (i.onHand <= 5) x.low++; }
    }
    setStock(m);
  });
  const load = () => api("/api/admin/settings").then((r) => { if (r.ok) setCfg(r.data.settings); });
  const loadProducts = () => api("/api/admin/products").then((r) => { if (r.ok) { setItems(r.data.items); setCanEdit(r.data.canEdit); } else say("Could not load products.", true); });
  // Cost price per option (what one piece costs you). `saved` is what the server has, `draft` what is typed.
  const [cost, setCost] = useState<{ ready: boolean; saved: Record<string, string>; draft: Record<string, string> }>({ ready: true, saved: {}, draft: {} });
  const loadCosts = () => api("/api/admin/products/costs").then((r) => { if (r.ok) { const m: Record<string, string> = {}; for (const [k, v] of Object.entries(r.data.costs as Record<string, number>)) m[k] = String(v); setCost({ ready: r.data.ready, saved: m, draft: m }); } });
  async function saveCosts(keys: string[]) {
    const costs = keys.filter((k) => (cost.draft[k] ?? "") !== (cost.saved[k] ?? "")).map((k) => ({ key: k, rupees: (cost.draft[k] ?? "").trim() === "" ? null : Number(cost.draft[k]) }));
    if (costs.some((c) => c.rupees !== null && (!Number.isFinite(c.rupees) || c.rupees < 0))) return say("Cost prices must be numbers, like 120 or 85.50.", true);
    if (!costs.length) return say("Nothing to save.");
    const r = await api("/api/admin/products/costs", { method: "PUT", body: JSON.stringify({ costs }) });
    say(r.ok ? "Cost prices saved." : r.data?.error === "needs_update" ? "Cost prices need a one-time database update first (migration 0019)." : "Could not save the cost prices.", !r.ok);
    if (r.ok) loadCosts();
  }
  useEffect(() => { loadProducts(); load(); loadStock(); loadCosts(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  if (!items || !cfg) return <p className="ad-empty">Loading…</p>;
  if (edit) return <Editor api={api} say={say} names={cfg.fragrances.map((x) => x.name)} collections={cfg.collections} nextId={Math.max(0, ...items.map((d) => Number(d.id.slice(1)))) + 1} state={edit} setState={setEdit} onDone={() => { setEdit(null); loadProducts(); loadStock(); }} />;

  async function toggle(d: Item) {
    const r = await api("/api/admin/products", { method: "PUT", body: JSON.stringify({ id: d.id, active: !d.active }) });
    say(r.ok ? (d.active ? "Hidden from the shop." : "Showing in the shop.") : "Could not update.", !r.ok); loadProducts();
  }
  async function remove(d: Item) {
    const msg = d.source === "added" ? `Delete ${d.name}? Past orders keep their details.` : `Put ${d.name} back to the original?`;
    if (!window.confirm(msg)) return;
    const r = await api("/api/admin/products", { method: "DELETE", body: JSON.stringify({ id: d.id }) });
    say(r.ok ? "Done." : "Could not do that.", !r.ok); loadProducts();
  }
  const cols = cfg.collections, skuFor = (d: Item) => skuOf(d, cols);
  const known = new Set(cols.map((c) => c.name)), counts: Record<string, number> = {};
  for (const d of items) counts[d.type] = (counts[d.type] ?? 0) + 1;
  const order = [...cols.map((c) => c.name), ...Object.keys(counts).filter((t) => !known.has(t))];
  const back = (to: typeof nav) => <nav className="ad-crumbs" aria-label="Breadcrumb"><button onClick={() => setNav({})}>Products</button>{to.page && <><span>/</span><b>{to.page === "frag" ? "Fragrances" : "Collections"}</b></>}{to.c && <><span>/</span>{to.p ? <button onClick={() => setNav({ c: to.c })}>{to.c}</button> : <b>{to.c}</b>}</>}{to.p && <><span>/</span><b>{items.find((d) => d.id === to.p)?.name}</b></>}</nav>;
  const dot = (d: Item) => <span role="img" aria-label={d.active ? "Showing in the shop" : "Hidden from the shop"} className={"ad-dot " + (d.active ? "ok" : "off")} title={d.active ? "Showing in the shop" : "Hidden from the shop"} />;
  const sk = (d: Item) => { const x = stock[d.id]; if (!x || !x.tracked) return <span className="ad-pill warn">Set stock</span>; if (x.out) return <span className="ad-pill bad">{x.out} sold out</span>; if (x.low) return <span className="ad-pill warn">{x.low} low</span>; return <span className="ad-pill ok">In stock</span>; };
  const add = <button className="ad-btn pri" disabled={!canEdit} onClick={() => setEdit({ id: null, slug: "", active: true, f: { ...blank(), type: nav.c ?? "" } })}>+ Add product</button>;
  const row = (d: Item) => <tr key={d.id} className="ad-click" tabIndex={0} onClick={() => setNav({ c: d.type, p: d.id })} onKeyDown={(e) => e.key === "Enter" && setNav({ c: d.type, p: d.id })}>
    <td style={{ width: 56 }}><img className="ad-thumb" src={d.cartImg || FALLBACK_IMG} alt="" /></td>
    <td><b>{d.name}</b><br /><small className="ad-mute">{skuFor(d)}</small></td><td>{inrPaise(d.price * 100)}</td><td>{sk(d)}</td><td>{dot(d)}</td><td className="ad-go">›</td></tr>;
  const table = (list: Item[]) => <div className="ad-panel"><div className="ad-tablewrap"><table><thead><tr><th /><th>Product</th><th>Price</th><th>Stock</th><th /><th /></tr></thead><tbody>{list.length === 0 && <tr><td colSpan={6} className="ad-empty">No products here yet.</td></tr>}{list.map(row)}</tbody></table></div></div>;

  const banner = !canEdit && <div className="ad-panel"><p style={{ margin: 0 }}>The database is not connected, so products can be read but not changed.</p></div>;
  const pd = nav.p ? items.find((d) => d.id === nav.p) : undefined;

  if (nav.page === "frag") return <div>{back(nav)}<Fragrances key={JSON.stringify(cfg.fragrances)} api={api} say={say} settings={cfg} canEdit={canEdit} onSaved={(fr) => setCfg({ ...cfg, fragrances: fr })} /></div>;
  if (nav.page === "cols") return <div>{back(nav)}<Collections key={JSON.stringify(cfg.collections)} api={api} say={say} settings={cfg} counts={counts} canEdit={canEdit} onSaved={(c) => setCfg({ ...cfg, collections: c })} /></div>;

  if (pd) {
    const opts = inv.filter((i) => i.productId === pd.id), fr = (n: string | null) => cfg.fragrances.find((x) => x.name === n);
    return <div>{back(nav)}{banner}
      <div className="ad-panel ad-phead"><img className="ad-thumb big" src={pd.cartImg || FALLBACK_IMG} alt="" />
        <div className="ad-pinfo"><h2>{pd.name} {dot(pd)}</h2><span className="ad-mute">{pd.type} · {skuFor(pd)} · {inrPaise(pd.price * 100)}{pd.weightG ? ` · ${pd.weightG} g` : ""}</span>{!pd.weightG && <span className="ad-pill warn" title="The courier weight falls back to the default until you set this">No weight</span>}</div>
        <div className="ad-tools">
          <button className="ad-btn sm" disabled={!canEdit} onClick={() => setEdit({ id: pd.id, slug: pd.slug, active: pd.active, f: toForm(pd) })}><Ic n="edit" s={13} /> Edit</button>
          <button className="ad-btn sm ic" title="Duplicate" aria-label="Duplicate" disabled={!canEdit} onClick={() => setEdit({ id: null, slug: "", active: false, f: { ...toForm(pd), name: `${pd.name} copy` } })}><Ic n="copy" s={13} /></button>
          {pd.active && <a className="ad-btn sm ic" title="View on website" aria-label="View on website" href={`/products/${pd.slug}`} target="_blank" rel="noreferrer"><Ic n="site" s={13} /></a>}
          <button className="ad-btn sm ic" title={pd.active ? "Hide" : "Show"} aria-label={pd.active ? "Hide" : "Show"} disabled={!canEdit} onClick={() => toggle(pd)}><Ic n={pd.active ? "hide" : "eye"} s={13} /></button>
          {pd.source !== "code" && <button className="ad-btn sm bad ic" title={pd.source === "added" ? "Delete" : "Reset"} aria-label={pd.source === "added" ? "Delete" : "Reset"} disabled={!canEdit} onClick={() => { remove(pd); setNav({ c: pd.type }); }}><Ic n="trash" s={13} /></button>}
        </div></div>
      <div className="ad-panel"><div className="ad-tools" style={{ padding: "10px 16px 0", justifyContent: "space-between" }}><b>Options and SKUs</b><button className="ad-btn sm" onClick={() => setNav({ page: "frag" })}>Fragrance names</button></div><div className="ad-tablewrap"><table><thead><tr><th>Option</th><th>SKU</th><th>Price</th><th>Cost price</th><th>Stock</th></tr></thead><tbody>
        {opts.length === 0 && <tr><td colSpan={5} className="ad-empty">No options yet.</td></tr>}
        {opts.map((o) => <tr key={o.key}><td><span className="ad-swatch" style={{ background: fr(o.scentName)?.color ?? "var(--ad-line)" }} />{o.scentName ?? "Standard"}</td><td><code>{o.sku}</code></td><td>{inrPaise(o.pricePaise)}</td><td><input className="ad-in" style={{ width: 96 }} type="number" min={0} step="0.01" inputMode="decimal" placeholder="Not set" aria-label={`Cost price in rupees for ${o.scentName ?? "Standard"}`} disabled={!canEdit || !cost.ready} value={cost.draft[o.key] ?? ""} onChange={(e) => setCost({ ...cost, draft: { ...cost.draft, [o.key]: e.target.value } })} /></td><td>{o.onHand === null ? <span className="ad-pill warn">Set stock</span> : o.onHand === 0 ? <span className="ad-pill bad">Sold out</span> : <span className={"ad-pill " + (o.onHand <= 5 ? "warn" : "ok")}>{o.onHand} left</span>}</td></tr>)}
      </tbody></table></div></div>
      <div className="ad-tools"><button className="ad-btn sm" disabled={!canEdit || !cost.ready || opts.every((o) => (cost.draft[o.key] ?? "") === (cost.saved[o.key] ?? ""))} onClick={() => saveCosts(opts.map((o) => o.key))}>Save cost prices</button>{!cost.ready && <span className="ad-mute">Cost prices need a one-time database update (migration 0019) before they can be saved.</span>}</div>
      <Hint label="What is the cost price?">What one piece costs you to make or buy, in rupees, before GST. It is only used for the Profit panel in Reports and is never shown to customers. Options with no cost are left out of the margin.</Hint>
      <Hint label="Where do I change stock?">Stock for each fragrance is set in the Inventory tab. Until you set a number there, a new product is never counted as sold out.</Hint></div>;
  }

  const list = items.filter((d) => (!nav.c || d.type === nav.c) && (!q.trim() || `${d.name} ${d.type} ${d.slug} ${skuFor(d)}`.toLowerCase().includes(q.trim().toLowerCase())));
  return <div>{banner}
    <div className="ad-tools"><input className="ad-in" placeholder="Search name or SKU" aria-label="Search products" value={q} onChange={(e) => setQ(e.target.value)} />{add}<button className="ad-btn" onClick={() => setNav({ page: "cols" })}>Collections</button></div>
    <div className="ad-chips" role="group" aria-label="Collection"><button className="ad-chip" aria-pressed={!nav.c} onClick={() => setNav({})}>All ({items.length})</button>{order.map((n) => <button key={n} className="ad-chip" aria-pressed={nav.c === n} onClick={() => setNav({ c: n })}>{n} ({counts[n] ?? 0})</button>)}</div>
    {table(list)}
  </div>;
}

function Editor({ api, say, names: FRAGRANCES, collections, nextId, state, setState, onDone }: { api: Api; say: Say; names: string[]; collections: Collection[]; nextId: number; state: { id: string | null; slug: string; active: boolean; f: Form }; setState: (s: null | typeof state) => void; onDone: () => void }) {
  const { f } = state, isNew = state.id === null;
  const [busy, setBusy] = useState(false), [up, setUp] = useState(false);
  const [init] = useState(() => JSON.stringify(f)), dirty = JSON.stringify(f) !== init;
  const leave = () => { if (!dirty || window.confirm("Discard your unsaved changes?")) setState(null); };
  useEffect(() => { if (!dirty) return; const h = (e: BeforeUnloadEvent) => { e.preventDefault(); }; addEventListener("beforeunload", h); return () => removeEventListener("beforeunload", h); }, [dirty]);
  const set = (patch: Partial<Form>) => setState({ ...state, f: { ...f, ...patch } });
  const txt = (k: "name" | "title" | "type" | "tagline" | "note" | "burnLabel" | "size" | "price" | "weightG" | "notesLabel" | "editorialAlt" | "single" | "tag" | "colour") => ({ value: (f[k] as string | undefined) ?? "", onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => set({ [k]: e.target.value } as Partial<Form>) });
  const toggleIn = <T,>(arr: T[], v: T) => (arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v]);

  async function addPhotos(files: FileList | null) {
    if (!files?.length) return;
    setUp(true);
    let gallery = f.gallery, cartImg = f.cartImg, editorial = f.editorial;
    for (const file of Array.from(files)) {
      if (gallery.length >= 8) { say("Up to 8 photos.", true); break; }
      const fd = new FormData(); fd.append("file", await shrink(file));
      const r = await api("/api/admin/upload", { method: "POST", body: fd });
      if (!r.ok) { say(r.data?.error === "not_an_image" ? "Use a JPG, PNG or WebP photo." : r.data?.error === "too_large" ? "That photo is too large." : "Upload failed.", true); continue; }
      gallery = [...gallery, { src: r.data.url, alt: "", label: "" }];
      cartImg ||= r.data.url; editorial ||= r.data.url;
    }
    setUp(false); set({ gallery, cartImg, editorial });
  }
  const photo = (i: number, patch: Partial<Form["gallery"][number]>) => set({ gallery: f.gallery.map((g, j) => (j === i ? { ...g, ...patch } : g)) });
  const move = (i: number, d: number) => { const g = [...f.gallery], j = i + d; if (j < 0 || j >= g.length) return; [g[i], g[j]] = [g[j], g[i]]; set({ gallery: g }); };
  const dropPhoto = (i: number) => { const gone = f.gallery[i].src; const g = f.gallery.filter((_, j) => j !== i); set({ gallery: g, cartImg: f.cartImg === gone ? g[0]?.src ?? "" : f.cartImg, editorial: f.editorial === gone ? g[0]?.src ?? "" : f.editorial }); };

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const data = toData(f);
    setBusy(true);
    const r = isNew
      ? await api("/api/admin/products", { method: "POST", body: JSON.stringify({ slug: state.slug || slugOf(f.name), data, active: state.active }) })
      : await api("/api/admin/products", { method: "PUT", body: JSON.stringify({ id: state.id, data, active: state.active }) });
    setBusy(false);
    if (r.ok) { say(isNew ? "Product added." : "Saved. The shop updates within a few minutes."); onDone(); }
    else say(r.data?.error === "slug_taken" ? "That web address is already used by another product." : r.data?.error === "sku_taken" ? "That SKU is already used by another product." : r.data?.error === "unknown_collection" ? "Pick one of the collections." : `Check the form${r.data?.detail ? ` (${r.data.detail})` : ""}.`, true);
  }
  const ready = f.gallery.length > 0;

  return <form onSubmit={save}>
    <div className="ad-tools" style={{ marginBottom: 12 }}><button type="button" className="ad-btn" onClick={leave}>Back to products</button><b>{isNew ? "New product" : f.name}</b>{dirty && <span className="ad-pill warn">Unsaved changes</span>}</div>

    <div className="ad-panel"><h3>Basics</h3><div className="ad-grid2">
      <div><label className="ad-lab" htmlFor="pr-name">Name</label><input id="pr-name" className="ad-in" maxLength={60} required {...txt("name")} onChange={(e) => setState({ ...state, slug: isNew ? slugOf(e.target.value) : state.slug, f: { ...f, name: e.target.value, title: f.title === f.name ? e.target.value : f.title } })} /></div>
      <div><label className="ad-lab" htmlFor="pr-slug">Web address</label><input id="pr-slug" className="ad-in" value={state.slug} disabled={!isNew} onChange={(e) => setState({ ...state, slug: slugOf(e.target.value) })} placeholder="stone-candle" /></div>
      <div><label className="ad-lab" htmlFor="pr-title">Heading on the product page</label><input id="pr-title" className="ad-in" maxLength={60} required {...txt("title")} /></div>
      <div><label className="ad-lab" htmlFor="pr-type">Collection</label><select id="pr-type" className="ad-in" required value={f.type} onChange={(e) => set({ type: e.target.value })}><option value="" disabled>Choose a collection</option>{collections.map((c) => <option key={c.name} value={c.name}>{c.name}</option>)}{f.type && !collections.some((c) => c.name === f.type) && <option value={f.type}>{f.type} (not a collection, pick another)</option>}</select></div>
      <div><label className="ad-lab" htmlFor="pr-sku">SKU</label><input id="pr-sku" className="ad-in" maxLength={24} pattern="[A-Za-z0-9][A-Za-z0-9\-]{2,23}" placeholder={defaultSku(f.type, isNew ? "p" + nextId : state.id!, collections) + " (automatic)"} value={f.sku} onChange={(e) => set({ sku: e.target.value.toUpperCase() })} /><div className="ad-mute" style={{ fontSize: 12 }}>Leave empty for the automatic one. Each fragrance adds -F1 to -F5.</div></div>
      <div><label className="ad-lab" htmlFor="pr-price">Price, rupees</label><input id="pr-price" className="ad-in" type="number" min={1} max={500000} required {...txt("price")} /></div>
      <div><label className="ad-lab" htmlFor="pr-weight">Packed weight, grams (product plus box, for the courier)</label><input id="pr-weight" className="ad-in" type="number" min={10} max={20000} required {...txt("weightG")} /></div>
      <div><label className="ad-lab" htmlFor="pr-size">Size or count (150 g, 25 sticks)</label><input id="pr-size" className="ad-in" maxLength={40} required {...txt("size")} /></div>
    </div>
    <label className="ad-lab" htmlFor="pr-tag">One line under the name</label><input id="pr-tag" className="ad-in" maxLength={140} required {...txt("tagline")} />
    <div className="ad-grid2">
      <div><label className="ad-lab" htmlFor="pr-note">Short line on the collection tile</label><input id="pr-note" className="ad-in" maxLength={80} required {...txt("note")} /></div>
      <div><label className="ad-lab" htmlFor="pr-burn">Burn badge (30 hr burn, Single piece)</label><input id="pr-burn" className="ad-in" maxLength={40} required {...txt("burnLabel")} /></div>
      <div><label className="ad-lab" htmlFor="pr-badge">Badge, optional (New)</label><input id="pr-badge" className="ad-in" maxLength={20} {...txt("tag")} /></div>
      <div><label className="ad-lab" htmlFor="pr-col">Colour, optional (shown as a filter)</label><input id="pr-col" className="ad-in" maxLength={30} {...txt("colour")} /></div>
    </div>
    <label className="ad-lab">Rituals</label><div className="ad-chks">{RITUALS.map((r) => <label key={r} className="ad-chk"><input type="checkbox" checked={f.rituals.includes(r)} onChange={() => set({ rituals: toggleIn(f.rituals, r) })} />{r}</label>)}</div>
    <label className="ad-chk" style={{ marginTop: 14 }}><input type="checkbox" checked={state.active} onChange={(e) => setState({ ...state, active: e.target.checked })} />Show in the shop</label></div>

    <div className="ad-panel" style={{ marginTop: 12 }}><h3>Fragrances</h3>
      <p style={{ margin: "0 0 8px", color: "var(--ad-mute)" }}>Tick the fragrances customers can choose. Leave all empty for a product with no choice. Each one needs its own scent description.</p>
      <div className="ad-chks">{FRAGRANCES.map((n, i) => <label key={n} className="ad-chk"><input type="checkbox" checked={f.scents.includes(i)} onChange={() => set({ scents: toggleIn(f.scents, i).sort() })} />{n}</label>)}</div>
      <label className="ad-lab" htmlFor="pr-nl">Label for the description (Notes, Colour)</label><input id="pr-nl" className="ad-in" maxLength={20} required {...txt("notesLabel")} />
      {f.scents.length ? f.scents.map((s) => <div key={s}><label className="ad-lab" htmlFor={`pr-n${s}`}>{FRAGRANCES[s]}</label><input id={`pr-n${s}`} className="ad-in" maxLength={300} required value={f.notes[s] ?? ""} onChange={(e) => set({ notes: { ...f.notes, [s]: e.target.value } })} /></div>)
        : <div><label className="ad-lab" htmlFor="pr-ns">Description</label><input id="pr-ns" className="ad-in" maxLength={300} required {...txt("single")} /></div>}</div>

    <div className="ad-panel" style={{ marginTop: 12 }}><h3>Photos</h3>
      <p style={{ margin: "0 0 10px", color: "var(--ad-mute)" }}>The first photo leads the product page. Large photos are shrunk automatically.</p>
      <div className="ad-photos">{f.gallery.map((g, i) => <div className="ad-photo" key={g.src + i}>
        <img src={g.src} alt="" />
        <input className="ad-in" aria-label={`Photo ${i + 1} short name`} placeholder="Short name (The vessel)" maxLength={30} required value={g.label} onChange={(e) => photo(i, { label: e.target.value })} />
        <input className="ad-in" aria-label={`Photo ${i + 1} description`} placeholder="Describe the photo" maxLength={120} required value={g.alt} onChange={(e) => photo(i, { alt: e.target.value })} />
        <label className="ad-chk"><input type="checkbox" checked={!!g.contain} onChange={(e) => photo(i, { contain: e.target.checked })} />Show whole image</label>
        <label className="ad-chk"><input type="radio" name="cart" checked={f.cartImg === g.src} onChange={() => set({ cartImg: g.src, cartContain: !!g.contain })} />Cart and tile photo</label>
        <label className="ad-chk"><input type="radio" name="edit" checked={f.editorial === g.src} onChange={() => set({ editorial: g.src })} />Wide photo</label>
        <div className="ad-tools"><button type="button" className="ad-btn sm" disabled={i === 0} aria-label={`Move photo ${i + 1} earlier`} onClick={() => move(i, -1)}>Earlier</button><button type="button" className="ad-btn sm" disabled={i === f.gallery.length - 1} aria-label={`Move photo ${i + 1} later`} onClick={() => move(i, 1)}>Later</button><button type="button" className="ad-btn sm bad" aria-label={`Remove photo ${i + 1}`} onClick={() => dropPhoto(i)}>Remove</button></div>
      </div>)}</div>
      <div style={{ marginTop: 12 }}><label className="ad-btn" style={{ cursor: "pointer" }}>{up ? "Uploading…" : "Add photos"}<input type="file" accept="image/jpeg,image/png,image/webp" multiple hidden disabled={up || f.gallery.length >= 8} onChange={(e) => { addPhotos(e.target.files); e.target.value = ""; }} /></label></div>
      <label className="ad-lab" htmlFor="pr-ea">Describe the wide photo</label><input id="pr-ea" className="ad-in" maxLength={120} required {...txt("editorialAlt")} /></div>

    <div className="ad-panel" style={{ marginTop: 12 }}><h3>Details</h3>
      <label className="ad-lab">Specifications</label>
      {f.specs.map((s, i) => <div className="ad-pair" key={i}>
        <input className="ad-in" aria-label={`Detail ${i + 1} label`} placeholder="Burn time" maxLength={40} value={s[0]} onChange={(e) => set({ specs: f.specs.map((x, j) => (j === i ? [e.target.value, x[1]] : x)) })} />
        <input className="ad-in" aria-label={`Detail ${i + 1} value`} placeholder="30 hours" maxLength={240} value={s[1]} onChange={(e) => set({ specs: f.specs.map((x, j) => (j === i ? [x[0], e.target.value] : x)) })} />
        <button type="button" className="ad-btn sm bad" aria-label={`Remove detail ${i + 1}`} disabled={f.specs.length === 1} onClick={() => set({ specs: f.specs.filter((_, j) => j !== i) })}>Remove</button></div>)}
      <button type="button" className="ad-btn sm" disabled={f.specs.length >= 8} onClick={() => set({ specs: [...f.specs, ["", ""]] })}>Add a line</button>
      <label className="ad-lab" htmlFor="pr-s1">Story, first paragraph</label><textarea id="pr-s1" className="ad-in ad-ta" maxLength={900} required value={f.story[0]} onChange={(e) => set({ story: [e.target.value, f.story[1]] })} />
      <label className="ad-lab" htmlFor="pr-s2">Story, second paragraph (optional)</label><textarea id="pr-s2" className="ad-in ad-ta" maxLength={900} value={f.story[1]} onChange={(e) => set({ story: [f.story[0], e.target.value] })} />
      <div className="ad-grid2">
        <div><label className="ad-lab" htmlFor="pr-bh">Burn or use, heading</label><input id="pr-bh" className="ad-in" maxLength={40} required value={f.burn[0]} onChange={(e) => set({ burn: [e.target.value, f.burn[1]] })} />
          <label className="ad-lab" htmlFor="pr-bt">Text</label><textarea id="pr-bt" className="ad-in ad-ta" maxLength={240} required value={f.burn[1]} onChange={(e) => set({ burn: [f.burn[0], e.target.value] })} /></div>
        <div><label className="ad-lab" htmlFor="pr-ch">Care, heading</label><input id="pr-ch" className="ad-in" maxLength={40} required value={f.care[0]} onChange={(e) => set({ care: [e.target.value, f.care[1]] })} />
          <label className="ad-lab" htmlFor="pr-ct">Text</label><textarea id="pr-ct" className="ad-in ad-ta" maxLength={240} required value={f.care[1]} onChange={(e) => set({ care: [f.care[0], e.target.value] })} /></div>
      </div></div>

    <div className="ad-sticky"><button className="ad-btn pri" disabled={busy || up || !ready}>{busy ? "Saving…" : isNew ? "Add product" : "Save changes"}</button><button type="button" className="ad-btn" onClick={leave}>Cancel</button>{!ready && <span style={{ alignSelf: "center", color: "var(--ad-mute)", fontSize: 13 }}>Add at least one photo.</span>}</div>
  </form>;
}
