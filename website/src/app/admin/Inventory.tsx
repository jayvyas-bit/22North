"use client";
import { useEffect, useMemo, useState } from "react";
import { History, Minus, PackageSearch, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { inrPaise } from "../../lib/money";
import { plainError } from "./plain";
import type { Api } from "./AdminViews";
import { DataTable, EmptyState, FilterBar, InlineStatus, SidePanel, SkeletonRows, SkeletonStats, StatCard, StatusPill, type Col } from "./ui";

type Say = (t: string, bad?: boolean) => void;
type Item = { key: string; sku?: string; name: string; type: string; scent: number; scentName?: string; pricePaise: number; onHand: number | null; waiting: number };
const when = (d: string) => new Date(d).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
const REASONS = ["Correction", "Stock received", "Damaged or lost", "Gift or sample", "Stock count"];
const optName = (i: Item) => i.scentName ?? (i.scent ? `Scent ${i.scent}` : "Standard");

/** The count box with minus and plus. Typing then tapping away (or Enter) saves; the server refuses if someone else changed the count meanwhile. */
function Counter({ i, busy, onSave }: { i: Item; busy: boolean; onSave: (key: string, n: number, was: number | null) => void }) {
  const [v, setV] = useState(i.onHand === null ? "" : String(i.onHand));
  useEffect(() => setV(i.onHand === null ? "" : String(i.onHand)), [i.onHand]);
  const commit = () => { if (v === "") return; const n = Number(v); if (!Number.isInteger(n) || n < 0) return setV(i.onHand === null ? "" : String(i.onHand)); if (n !== i.onHand) onSave(i.key, n, i.onHand); };
  return <span className="adp-counter">
    <Button type="button" variant="outline" size="icon" aria-label={`One less ${i.name} ${optName(i)}`} disabled={!i.onHand || busy} onClick={() => onSave(i.key, (i.onHand ?? 0) - 1, i.onHand)}><Minus size={16} /></Button>
    <input className="ad-in" type="number" inputMode="numeric" min={0} placeholder="Set" disabled={busy} value={v} aria-label={`Stock for ${i.name} ${optName(i)}`} onChange={(e) => setV(e.target.value)} onBlur={commit} onKeyDown={(e) => { if (e.key === "Enter") (e.target as HTMLInputElement).blur(); if (e.key === "Escape") setV(i.onHand === null ? "" : String(i.onHand)); }} />
    <Button type="button" variant="outline" size="icon" aria-label={`One more ${i.name} ${optName(i)}`} disabled={busy} onClick={() => onSave(i.key, (i.onHand ?? 0) + 1, i.onHand)}><Plus size={16} /></Button>
  </span>;
}

export default function Inventory({ api, say }: { api: Api; say: Say }) {
  const [items, setItems] = useState<Item[] | null>(null), [q, setQ] = useState(""), [only, setOnly] = useState("all"), [col, setCol] = useState("all");
  const [failed, setFailed] = useState(false), [lowAt, setLowAt] = useState(5), [saving, setSaving] = useState<string | null>(null);
  const [reason, setReason] = useState(REASONS[0]), [hist, setHist] = useState<{ key: string; rows: { who: string; detail: string; at: string }[] | null } | null>(null);
  const load = () => api("/api/admin/inventory", { cache: "no-store" }).then((r) => (r.ok ? (setItems(r.data.items), setLowAt(r.data.lowAt || 5), setFailed(false)) : setFailed(true)));
  useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  async function showHist(key: string) { setHist({ key, rows: null }); const r = await api(`/api/admin/inventory?history=${key}`, { cache: "no-store" }); setHist({ key, rows: r.ok ? r.data.history : [] }); }
  async function save(key: string, onHand: number | null, was: number | null) {
    if (saving) return;
    setSaving(key);
    try {
      const r = await api("/api/admin/inventory", { method: "PATCH", body: JSON.stringify({ key, onHand, reason, expectedOnHand: was }) });
      say(r.ok ? (onHand === 0 ? "Stock saved. It now shows as sold out." : was === 0 && onHand ? "Stock saved. It is back on sale, and anyone waiting is being told." : "Stock saved.") : plainError(r, "Could not save stock. Reload and try again."), !r.ok);
      await load();
    } catch { say("Could not reach the server. Check your connection and try again.", true); }
    finally { setSaving(null); }
  }
  const s = useMemo(() => {
    const it = items ?? [], low = (i: Item) => i.onHand !== null && i.onHand > 0 && i.onHand <= lowAt;
    return { low, out: it.filter((i) => i.onHand === 0), lows: it.filter(low), none: it.filter((i) => i.onHand === null), wait: it.filter((i) => i.waiting > 0), tracked: it.filter((i) => i.onHand !== null), types: [...new Set(it.map((i) => i.type))] };
  }, [items, lowAt]);

  if (!items) return failed ? <EmptyState icon={PackageSearch} title="Stock did not load" hint="Check your connection, then try again." action={<Button onClick={() => { setFailed(false); load(); }}>Try again</Button>} />
    : <div aria-busy="true" aria-label="Loading stock"><SkeletonStats n={4} /><div className="adx-skgap" /><SkeletonRows rows={6} cols={5} /></div>;

  const match = (i: Item) => (col === "all" || i.type === col) && (!q.trim() || `${i.name} ${i.scentName ?? ""} ${i.type} ${i.sku ?? ""}`.toLowerCase().includes(q.trim().toLowerCase()));
  const keep: Record<string, (i: Item) => boolean> = { all: () => true, out: (i) => i.onHand === 0, low: s.low, none: (i) => i.onHand === null, wait: (i) => i.waiting > 0 };
  const list = items.filter((i) => match(i) && keep[only](i));
  const busyAny = !!saving;
  const cols: Col<Item>[] = [
    { key: "n", header: "Product", primary: true, render: (i) => <span className="adp-prodtext"><b>{i.name}</b><small>{optName(i)} · {i.type}</small></span> },
    { key: "sku", header: "SKU", render: (i) => <code>{i.sku}</code> },
    { key: "p", header: "Price", num: true, render: (i) => inrPaise(i.pricePaise) },
    { key: "s", header: "In stock", actions: true, render: (i) => <span className="adp-stock"><Counter i={i} busy={busyAny} onSave={save} />{i.onHand === 0 ? <StatusPill tone="bad">Sold out</StatusPill> : i.onHand !== null && i.onHand <= lowAt ? <StatusPill tone="warn">Running low</StatusPill> : i.onHand === null ? <StatusPill tone="neutral" title="Never shown as sold out until a number is set">No count</StatusPill> : null}</span> },
    { key: "w", header: "Waiting", num: true, render: (i) => (i.waiting ? <StatusPill tone="info">{i.waiting} waiting</StatusPill> : <span className="adx-note">None</span>) },
    { key: "h", header: <span className="sr-only">History</span>, actions: true, render: (i) => <Button type="button" variant="outline" size="sm" aria-label={`Stock history for ${i.name} ${optName(i)}`} onClick={() => showHist(i.key)}><History size={15} />History</Button> },
  ];
  const hi = hist ? items.find((x) => x.key === hist.key) : undefined;
  return <div className="adp-list">
    <div className="adx-stats">
      <StatCard label="With a stock count" value={s.tracked.length} hint={`of ${items.length} pieces`} />
      <StatCard label="Running low" value={s.lows.length} hint={`${lowAt} or fewer left`} />
      <StatCard label="Sold out" value={s.out.length} hint="Cannot be bought" />
      <StatCard label="Customers waiting" value={items.reduce((n, i) => n + i.waiting, 0)} hint="For sold-out pieces" />
    </div>
    <div className="adx-skgap" />
    <FilterBar search={{ value: q, onChange: setQ, placeholder: "Search product, fragrance or SKU", label: "Search stock" }}
      chips={[{ key: "all", label: "All", count: items.length }, { key: "out", label: "Sold out", count: s.out.length }, { key: "low", label: "Running low", count: s.lows.length }, { key: "none", label: "No count yet", count: s.none.length }, { key: "wait", label: "Someone waiting", count: s.wait.length }]} active={only} onChip={setOnly}
      right={<>
        <label className="adp-sel"><span>Collection</span><select className="ad-in" value={col} onChange={(e) => setCol(e.target.value)}><option value="all">All collections</option>{s.types.map((t) => <option key={t} value={t}>{t}</option>)}</select></label>
        <label className="adp-sel"><span>Reason for changes</span><select className="ad-in" title="Written into the history of each change" value={reason} onChange={(e) => setReason(e.target.value)}>{REASONS.map((r) => <option key={r}>{r}</option>)}</select></label></>} />
    <InlineStatus tone="info" detail="Each change saves straight away and is written to that piece's history with the reason chosen above. If sold-out stock is topped up, everyone waiting for it gets an email. If someone else changed the same count a moment ago, you will be asked to reload first, so nothing is overwritten.">Type a number and press Enter or tap away to save</InlineStatus>
    <div className="adx-skgap" />
    <DataTable<Item> mobileCards rows={list} rowKey={(i) => i.key} columns={cols}
      empty={<EmptyState icon={PackageSearch} title={only === "all" && !q.trim() && col === "all" ? "No pieces to count yet" : "Nothing matches"} hint={only === "out" ? "Nothing is sold out right now." : only === "low" ? "Nothing is running low." : only === "all" && !q.trim() && col === "all" ? "Add products first, then count them here." : "Try a different search or filter."} action={only !== "all" || q || col !== "all" ? <Button variant="outline" onClick={() => { setOnly("all"); setQ(""); setCol("all"); }}>Show everything</Button> : undefined} />} />
    <SidePanel open={!!hist} onOpenChange={(o) => !o && setHist(null)} title="Stock history" subtitle={hi ? `${hi.name} · ${optName(hi)}` : undefined}>
      {!hist?.rows ? <SkeletonRows rows={4} cols={2} /> : hist.rows.length === 0 ? <EmptyState compact title="No changes recorded yet" hint="Changes you make here are listed. Sales take stock off automatically and are not listed." />
        : <ul className="adp-hist">{hist.rows.map((h, k) => <li key={k}><span>{h.detail}</span><small>{h.who} · {when(h.at)}</small></li>)}</ul>}
    </SidePanel>
  </div>;
}
