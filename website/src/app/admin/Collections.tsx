"use client";
import { useEffect, useState } from "react";
import { ArrowDown, ArrowUp, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Collection, ShopSettings } from "../../site/shop-settings";
import type { Api } from "./AdminViews";
import { ConfirmButton, Field, InlineStatus, PageHeader, StatusPill } from "./ui";

type Say = (t: string, bad?: boolean) => void;

// The groups the range is organised into. A product's type is its collection's name, so a name is fixed once it exists;
// the code prefixes SKUs (CAN-001) and the order here is the order shoppers see.
export default function Collections({ api, say, settings, counts, canEdit, onSaved }: { api: Api; say: Say; settings: ShopSettings; counts: Record<string, number>; canEdit: boolean; onSaved: (c: Collection[]) => void }) {
  const [rows, setRows] = useState<Collection[]>(settings.collections), [busy, setBusy] = useState(false), [added, setAdded] = useState<string[]>([]), [tried, setTried] = useState(false);
  const dirty = JSON.stringify(rows) !== JSON.stringify(settings.collections);
  useEffect(() => { if (!dirty) return; const h = (e: BeforeUnloadEvent) => e.preventDefault(); addEventListener("beforeunload", h); return () => removeEventListener("beforeunload", h); }, [dirty]);
  const set = (i: number, patch: Partial<Collection>) => setRows(rows.map((r, j) => (j === i ? { ...r, ...patch } : r)));
  const move = (i: number, d: number) => { const a = [...rows], j = i + d; if (j < 0 || j >= a.length) return; [a[i], a[j]] = [a[j], a[i]]; setRows(a); };
  const clean = (a: Collection[]) => a.map((x) => ({ ...x, name: x.name.trim(), code: x.code.trim().toUpperCase(), blurb: x.blurb.trim() }));
  const c = clean(rows), dupName = (i: number) => c.some((x, j) => j !== i && x.name && x.name.toLowerCase() === c[i].name.toLowerCase()), dupCode = (i: number) => c.some((x, j) => j !== i && x.code && x.code === c[i].code);
  const err = (i: number) => ({ name: !c[i].name ? "Give it a name." : c[i].name.length > 30 ? "Use 30 characters or fewer." : dupName(i) ? "Another collection has this name." : undefined, code: !/^[A-Z0-9]{2,5}$/.test(c[i].code) ? "Use 2 to 5 capital letters or numbers." : dupCode(i) ? "Another collection has this code." : undefined });
  const bad = rows.some((_, i) => err(i).name || err(i).code);
  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (bad) { setTried(true); return say("Fix the highlighted collections first.", true); }
    setBusy(true);
    const r = await api("/api/admin/settings", { method: "PUT", body: JSON.stringify({ ...settings, collections: c }) });
    setBusy(false);
    if (r.ok) { setRows(c); setAdded([]); setTried(false); onSaved(c); say("Collections saved. Live on the site within a minute."); } else say("Could not save. Names need 1 to 30 characters and codes 2 to 5 capital letters or digits.", true);
  }
  return <form className="adp-sub" onSubmit={save} noValidate>
    <PageHeader title="Collections" description="The groups your range is sorted into. Shoppers see them in this order." hint="Every product sits in one collection. Its SKU starts with the collection code, such as CAN-001." />
    <div className="adx-block adp-rows">
      <ol className="adp-rowlist">{rows.map((r, i) => { const fresh = added.includes(r.name) || !settings.collections.some((x) => x.name === r.name), n = counts[r.name] ?? 0, e = tried ? err(i) : { name: undefined, code: undefined };
        return <li key={i} className="adp-rowitem">
          <span className="adp-rownum" aria-hidden="true">{i + 1}</span>
          <div className="adp-rowfields adp-col">
            <Field label="Name" error={e.name} hint={fresh ? undefined : "Fixed once created, because products and links use it."}><input className="ad-in" maxLength={30} readOnly={!fresh} value={r.name} onChange={(ev) => set(i, { name: ev.target.value })} /></Field>
            <Field label="Code" error={e.code} hint="Starts the SKU."><input className="ad-in" maxLength={5} value={r.code} onChange={(ev) => set(i, { code: ev.target.value.toUpperCase() })} /></Field>
            <Field label="Short line" hint="Shown on the collection tile."><input className="ad-in" maxLength={80} value={r.blurb} onChange={(ev) => set(i, { blurb: ev.target.value })} /></Field>
          </div>
          <div className="adp-rowside"><StatusPill tone={n ? "info" : "neutral"}>{n} {n === 1 ? "product" : "products"}</StatusPill>
            <div className="adp-rowacts">
              <Button type="button" variant="outline" size="icon" disabled={i === 0} onClick={() => move(i, -1)} aria-label={`Move ${r.name || `collection ${i + 1}`} up`}><ArrowUp size={16} /></Button>
              <Button type="button" variant="outline" size="icon" disabled={i === rows.length - 1} onClick={() => move(i, 1)} aria-label={`Move ${r.name || `collection ${i + 1}`} down`}><ArrowDown size={16} /></Button>
              {n > 0 || rows.length === 1 ? <Button type="button" variant="outline" disabled title={n > 0 ? "Move or remove its products first" : "Keep at least one collection"}>Remove</Button>
                : <ConfirmButton danger message={`Remove ${r.name || "this collection"}? It has no products, so nothing else changes.`} onConfirm={() => setRows(rows.filter((_, j) => j !== i))}>Remove</ConfirmButton>}
            </div></div>
        </li>; })}</ol>
      <div className="adp-rowfoot"><Button type="button" variant="outline" disabled={rows.length >= 20} onClick={() => { const name = `New collection ${rows.length + 1}`; setAdded([...added, name]); setRows([...rows, { name, code: "", blurb: "" }]); }}><Plus size={15} />Add a collection</Button></div>
      <p className="adx-note">Changing a code does not touch SKUs already written on products. It only affects products that use the automatic SKU. A collection can be removed only while it has no products.</p>
    </div>
    <div className="adp-savebar" role="region" aria-label="Save"><span className="adp-savemsg" role="status">{dirty ? "You have unsaved changes." : "No changes yet."}</span>
      {dirty && <Button type="button" variant="outline" onClick={() => { setRows(settings.collections); setAdded([]); setTried(false); }}>Undo changes</Button>}
      <Button type="submit" disabled={busy || !dirty || !canEdit}>{busy ? "Saving..." : "Save collections"}</Button></div>
    {!canEdit && <InlineStatus tone="warn">The database is not connected, so changes cannot be saved.</InlineStatus>}
  </form>;
}
