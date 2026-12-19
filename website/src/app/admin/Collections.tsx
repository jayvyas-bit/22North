"use client";
import { useState } from "react";
import type { Collection, ShopSettings } from "../../site/shop-settings";
import type { Api } from "./AdminViews";

type Say = (t: string, bad?: boolean) => void;

// The groups the range is organised into. A product's type is its collection's name, so a name is fixed once it exists;
// the code prefixes SKUs (CAN-001) and the order here is the order shoppers see.
export default function Collections({ api, say, settings, counts, canEdit, onSaved }: { api: Api; say: Say; settings: ShopSettings; counts: Record<string, number>; canEdit: boolean; onSaved: (c: Collection[]) => void }) {
  const [rows, setRows] = useState<Collection[]>(settings.collections), [busy, setBusy] = useState(false), [added, setAdded] = useState<string[]>([]);
  const [open, setOpen] = useState(false);
  const dirty = JSON.stringify(rows) !== JSON.stringify(settings.collections);
  const set = (i: number, patch: Partial<Collection>) => setRows(rows.map((r, j) => (j === i ? { ...r, ...patch } : r)));
  const move = (i: number, d: number) => { const a = [...rows], j = i + d; if (j < 0 || j >= a.length) return; [a[i], a[j]] = [a[j], a[i]]; setRows(a); };
  const clean = (a: Collection[]) => a.map((x) => ({ ...x, name: x.name.trim(), code: x.code.trim().toUpperCase(), blurb: x.blurb.trim() }));
  async function save(e: React.FormEvent) {
    e.preventDefault();
    const c = clean(rows);
    if (new Set(c.map((x) => x.name.toLowerCase())).size !== c.length) return say("Two collections have the same name.", true);
    if (new Set(c.map((x) => x.code)).size !== c.length) return say("Two collections have the same code.", true);
    setBusy(true);
    const r = await api("/api/admin/settings", { method: "PUT", body: JSON.stringify({ ...settings, collections: c }) });
    setBusy(false);
    if (r.ok) { setRows(c); setAdded([]); onSaved(c); say("Collections saved. The shop updates within a minute."); } else say("Names need 1-30 characters, codes 2-5 capital letters or digits.", true);
  }
  return <form className="ad-panel" style={{ marginBottom: 12 }} onSubmit={save}>
    <div className="ad-tools"><h3 style={{ margin: 0 }}>Collections</h3><span className="ad-mute">{rows.map((r) => `${r.name} (${counts[r.name] ?? 0})`).join(" · ")}</span><div style={{ flex: 1 }} /><button type="button" className="ad-btn sm" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? "Close" : "Manage"}</button></div>
    {open && <>
      <p style={{ margin: "8px 0", color: "var(--ad-mute)" }}>Every product sits in one collection, and its SKU starts with the collection code (CAN-001, INC-002). A name cannot be changed once it exists, because products and shop links use it. A collection can be removed only while it has no products.</p>
      <div className="ad-tablewrap"><table><thead><tr><th>Name</th><th>Code</th><th>Short line</th><th className="num">Products</th><th /></tr></thead><tbody>
        {rows.map((r, i) => { const fresh = added.includes(r.name) || !settings.collections.some((c) => c.name === r.name), n = counts[r.name] ?? 0; return <tr key={i}>
          <td><input className="ad-in" aria-label={`Collection ${i + 1} name`} required maxLength={30} readOnly={!fresh} title={fresh ? "" : "Names are fixed once created"} value={r.name} onChange={(e) => set(i, { name: e.target.value })} /></td>
          <td><input className="ad-in" aria-label={`Collection ${i + 1} code`} required maxLength={5} pattern="[A-Za-z0-9]{2,5}" style={{ width: 90 }} value={r.code} onChange={(e) => set(i, { code: e.target.value.toUpperCase() })} /></td>
          <td><input className="ad-in" aria-label={`Collection ${i + 1} line`} maxLength={80} value={r.blurb} onChange={(e) => set(i, { blurb: e.target.value })} /></td>
          <td className="num">{n}</td>
          <td><div className="ad-tools"><button type="button" className="ad-btn sm" disabled={i === 0} onClick={() => move(i, -1)} aria-label={`Move ${r.name || `collection ${i + 1}`} up`}>↑</button><button type="button" className="ad-btn sm" disabled={i === rows.length - 1} onClick={() => move(i, 1)} aria-label={`Move ${r.name || `collection ${i + 1}`} down`}>↓</button>
            <button type="button" className="ad-btn sm bad" disabled={n > 0 || rows.length === 1} title={n > 0 ? "Move or remove its products first" : ""} onClick={() => setRows(rows.filter((_, j) => j !== i))}>Remove</button></div></td>
        </tr>; })}
      </tbody></table></div>
      <div className="ad-tools" style={{ marginTop: 8 }}>
        <button type="button" className="ad-btn" disabled={rows.length >= 20} onClick={() => { const name = `New collection ${rows.length + 1}`; setAdded([...added, name]); setRows([...rows, { name, code: "", blurb: "" }]); }}>Add a collection</button>
        <button className="ad-btn pri" disabled={busy || !dirty || !canEdit}>{busy ? "Saving…" : "Save collections"}</button>
      </div>
      <p style={{ margin: "8px 0 0", color: "var(--ad-mute)", fontSize: 13 }}>Changing a code does not change SKUs already written on products; it only affects products that use the automatic SKU.</p>
    </>}
  </form>;
}
