"use client";
import { useState } from "react";
import type { Fragrance, ShopSettings } from "../../site/shop-settings";
import type { Api } from "./AdminViews";

type Say = (t: string, bad?: boolean) => void;

// The five fragrances every product page, collection tile, filter and order uses. Products pick from these by position, so they can be renamed but not reordered or removed.
export default function Fragrances({ api, say, settings, canEdit, onSaved }: { api: Api; say: Say; settings: ShopSettings; canEdit: boolean; onSaved: (f: Fragrance[]) => void }) {
  const [rows, setRows] = useState<Fragrance[]>(settings.fragrances), [busy, setBusy] = useState(false);
  const dirty = JSON.stringify(rows) !== JSON.stringify(settings.fragrances);
  const set = (i: number, patch: Partial<Fragrance>) => setRows(rows.map((r, j) => (j === i ? { ...r, ...patch } : r)));
  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const r = await api("/api/admin/settings", { method: "PUT", body: JSON.stringify({ ...settings, fragrances: rows.map((x) => ({ ...x, name: x.name.trim(), note: x.note.trim() })) }) });
    setBusy(false);
    if (r.ok) { onSaved(rows.map((x) => ({ ...x, name: x.name.trim(), note: x.note.trim() }))); say("Saved. Pages show the new names within a minute."); }
    else say("Names must be filled in and different from each other.", true);
  }
  return <form className="ad-panel" style={{ marginBottom: 12 }} onSubmit={save}>
    <h3>Fragrances</h3>
    <p style={{ margin: "0 0 8px", color: "var(--ad-mute)" }}>These names appear on product pages, collection tiles, the filter, the cart and orders. Carts already in progress keep the old name.</p>
    <div className="ad-tablewrap"><table><thead><tr><th>Name</th><th>Short note</th><th>Colour</th></tr></thead><tbody>
      {rows.map((r, i) => <tr key={i}>
        <td><input className="ad-in" aria-label={`Fragrance ${i + 1} name`} required maxLength={40} value={r.name} onChange={(e) => set(i, { name: e.target.value })} /></td>
        <td><input className="ad-in" aria-label={`Fragrance ${i + 1} note`} maxLength={80} value={r.note} onChange={(e) => set(i, { note: e.target.value })} /></td>
        <td><input type="color" aria-label={`Fragrance ${i + 1} colour`} value={r.color} onChange={(e) => set(i, { color: e.target.value })} /></td>
      </tr>)}
    </tbody></table></div>
    <div style={{ marginTop: 8 }}><button className="ad-btn pri" disabled={busy || !dirty || !canEdit}>{busy ? "Saving…" : "Save fragrances"}</button></div>
  </form>;
}
