"use client";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import type { Fragrance, ShopSettings } from "../../site/shop-settings";
import type { Api } from "./AdminViews";
import { Field, InlineStatus, PageHeader } from "./ui";

type Say = (t: string, bad?: boolean) => void;

// The five fragrances every product page, collection tile, filter and order uses. Products pick from these by position, so they can be renamed but not reordered or removed.
export default function Fragrances({ api, say, settings, canEdit, onSaved }: { api: Api; say: Say; settings: ShopSettings; canEdit: boolean; onSaved: (f: Fragrance[]) => void }) {
  const [rows, setRows] = useState<Fragrance[]>(settings.fragrances), [busy, setBusy] = useState(false), [tried, setTried] = useState(false);
  const dirty = JSON.stringify(rows) !== JSON.stringify(settings.fragrances);
  useEffect(() => { if (!dirty) return; const h = (e: BeforeUnloadEvent) => e.preventDefault(); addEventListener("beforeunload", h); return () => removeEventListener("beforeunload", h); }, [dirty]);
  const set = (i: number, patch: Partial<Fragrance>) => setRows(rows.map((r, j) => (j === i ? { ...r, ...patch } : r)));
  const names = rows.map((r) => r.name.trim().toLowerCase());
  const err = (i: number) => (!names[i] ? "Give it a name." : names.indexOf(names[i]) !== i || names.lastIndexOf(names[i]) !== i ? "Two fragrances share this name." : undefined);
  const bad = rows.some((_, i) => err(i));
  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (bad) { setTried(true); return say("Fix the highlighted names first.", true); }
    setBusy(true);
    const next = rows.map((x) => ({ ...x, name: x.name.trim(), note: x.note.trim() }));
    const r = await api("/api/admin/settings", { method: "PUT", body: JSON.stringify({ ...settings, fragrances: next }) });
    setBusy(false);
    if (r.ok) { setTried(false); onSaved(next); say("Saved. Pages show the new names within a minute."); }
    else say("Could not save. Names must be filled in and different from each other.", true);
  }
  return <form className="adp-sub" onSubmit={save} noValidate>
    <PageHeader title="Fragrances" description="The five scents customers choose between. You can rename them, but not reorder or remove them." hint="Names appear on product pages, collection tiles, the filter, the cart and orders. Carts already in progress keep the old name." />
    <div className="adx-block adp-rows">
      <ol className="adp-rowlist">{rows.map((r, i) => <li key={i} className="adp-rowitem">
        <span className="adp-rownum adp-swatch" style={{ background: r.color }} aria-hidden="true" />
        <div className="adp-rowfields adp-frag">
          <Field label="Name" error={tried ? err(i) : undefined}><input className="ad-in" maxLength={40} value={r.name} onChange={(e) => set(i, { name: e.target.value })} /></Field>
          <Field label="Short note" hint="Shown under the name."><input className="ad-in" maxLength={80} value={r.note} onChange={(e) => set(i, { note: e.target.value })} /></Field>
          <Field label="Colour dot" hint="Used in filters."><input type="color" className="adp-colour" value={r.color} onChange={(e) => set(i, { color: e.target.value })} /></Field>
        </div></li>)}</ol>
    </div>
    <div className="adp-savebar" role="region" aria-label="Save"><span className="adp-savemsg" role="status">{dirty ? "You have unsaved changes." : "No changes yet."}</span>
      {dirty && <Button type="button" variant="outline" onClick={() => { setRows(settings.fragrances); setTried(false); }}>Undo changes</Button>}
      <Button type="submit" disabled={busy || !dirty || !canEdit}>{busy ? "Saving..." : "Save fragrances"}</Button></div>
    {!canEdit && <InlineStatus tone="warn">The database is not connected, so changes cannot be saved.</InlineStatus>}
  </form>;
}
