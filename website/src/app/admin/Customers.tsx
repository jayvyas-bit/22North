"use client";
import { useEffect, useMemo, useState } from "react";
import { csvCell } from "./csv";
import { inrPaise } from "../../lib/money";
import { filterCustomers, type Customer, type Segment } from "../../server/customers";
import { can, type Role } from "../../server/permissions";
import { Pill, Sk, itemsText, when, type Api, type Order } from "./AdminViews";

type Say = (t: string, bad?: boolean) => void;
const SEG: Record<Segment, { label: string; tone: string; hint: string }> = {
  new: { label: "New", tone: "", hint: "One order so far" },
  repeat: { label: "Repeat", tone: "info", hint: "Two or more orders" },
  vip: { label: "VIP", tone: "ok", hint: "Three or more orders, or among the biggest spenders" },
  at_risk: { label: "At risk", tone: "warn", hint: "Ordered twice or more, but nothing in the last 90 days" },
};
const day = (d: string) => new Date(d).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
const SegPill = ({ s }: { s: Segment }) => <span className={`ad-pill ${SEG[s].tone}`} title={SEG[s].hint}>{SEG[s].label}</span>;
type Sort = "spent" | "last" | "orders";

export function Customers({ api, open, say, role = "owner" }: { api: Api; open: (email: string) => void; say?: Say; role?: Role }) {
  const [who, setWho] = useState<string | null>(null), [q, setQ] = useState(""), [seg, setSeg] = useState<Segment | "all">("all"), [sort, setSort] = useState<Sort>("spent"), [wa, setWa] = useState(false);
  const [d, setD] = useState<{ customers: Customer[]; truncated: boolean; canNote: boolean } | null>(null), [err, setErr] = useState(false);
  const load = () => api("/api/admin/customers").then((r) => (r.ok ? setD(r.data) : setErr(true)));
  useEffect(() => { load(); }, [api]); // eslint-disable-line react-hooks/exhaustive-deps
  const counts = useMemo(() => { const c: Record<string, number> = { all: d?.customers.length ?? 0 }; for (const x of d?.customers ?? []) c[x.segment] = (c[x.segment] ?? 0) + 1; return c; }, [d]);
  const list = useMemo(() => {
    const l = filterCustomers(d?.customers ?? [], { q, segment: seg, whatsappOnly: wa });
    return [...l].sort((a, b) => sort === "last" ? (a.last < b.last ? 1 : -1) : sort === "orders" ? b.orders - a.orders || b.spentPaise - a.spentPaise : b.spentPaise - a.spentPaise);
  }, [d, q, seg, wa, sort]);
  if (err) return <p className="ad-empty">Could not load customers. Press Refresh to try again.</p>;
  if (!d) return <Sk />;
  const current = who ? d.customers.find((c) => c.email === who) : null;
  function exportCsv() {
    const head = ["Name", "Email", "Phone", "City", "State", "Orders", "Spent (INR)", "Average order (INR)", "Cash on delivery orders", "Online orders", "Returns", "First order", "Last order", "Segment", "Tags", "Agreed to WhatsApp updates"];
    const rows = list.map((c) => [c.name, c.email, c.phone, c.city, c.state, c.orders, c.spentPaise / 100, c.avgPaise / 100, c.cod, c.online, c.returns, c.first.slice(0, 10), c.last.slice(0, 10), SEG[c.segment].label, c.tags.join("; "), c.whatsapp ? "yes" : "no"]);
    const blob = new Blob(["﻿" + [head, ...rows].map((r) => r.map(csvCell).join(",")).join("\n")], { type: "text/csv" }), a = document.createElement("a");
    a.href = URL.createObjectURL(blob); a.download = `customers-${new Date().toISOString().slice(0, 10)}.csv`; a.click(); URL.revokeObjectURL(a.href);
    say?.(`Exported ${list.length} customers.`);
  }
  return <>{current && <CustomerPanel c={current} api={api} close={() => setWho(null)} openOrders={open} canEdit={can(role, "customers.edit") && d.canNote} say={say} saved={(tags, note) => setD({ ...d, customers: d.customers.map((x) => (x.email === current.email ? { ...x, tags, note } : x)) })} />}
    <div className="ad-tools"><input className="ad-in" placeholder="Search name, email or phone" aria-label="Search customers" value={q} onChange={(e) => setQ(e.target.value)} />
      <select className="ad-in" aria-label="Sort by" style={{ width: "auto" }} value={sort} onChange={(e) => setSort(e.target.value as Sort)}><option value="spent">Biggest spenders</option><option value="last">Latest order</option><option value="orders">Most orders</option></select>
      <label className="ad-mute" title="Only people who ticked the WhatsApp box at checkout"><input type="checkbox" checked={wa} onChange={(e) => setWa(e.target.checked)} /> Agreed to WhatsApp</label>
      <button className="ad-btn sm" onClick={exportCsv} disabled={!list.length}>Export {list.length} to CSV</button></div>
    <div className="ad-chips" role="group" aria-label="Customer type" style={{ margin: "10px 0" }}>{(["all", "new", "repeat", "vip", "at_risk"] as const).map((k) => <button key={k} className="ad-chip" aria-pressed={seg === k} onClick={() => setSeg(k)} title={k === "all" ? "Everyone" : SEG[k].hint}>{k === "all" ? "All" : SEG[k].label} ({counts[k] ?? 0})</button>)}</div>
    <p className="ad-mute">{d.customers.length} customers. Showing {Math.min(list.length, 200)} of {list.length}{d.truncated ? " (latest 20,000 orders only)" : ""}.</p>
    <div className="ad-panel">{list.length === 0 ? <p className="ad-empty">No customers match.</p> : <div className="ad-tablewrap"><table><thead><tr><th>Customer</th><th>Place</th><th className="num">Orders</th><th className="num">Spent</th><th>Last order</th><th>Type</th></tr></thead>
      <tbody>{list.slice(0, 200).map((c) => <tr key={c.email} className="click" tabIndex={0} aria-label={`Open ${c.name || c.email}`} onClick={() => setWho(c.email)} onKeyDown={(e) => { if (e.key === "Enter") setWho(c.email); }}><td>{c.name ? <><b>{c.name}</b><br /><small className="ad-mute">{c.email}</small></> : c.email}</td><td>{c.city || "–"}</td><td className="num">{c.orders}</td><td className="num">{inrPaise(c.spentPaise)}</td><td>{day(c.last)}</td><td><SegPill s={c.segment} />{c.tags.map((t) => <span key={t} className="ad-pill" style={{ marginLeft: 4 }}>{t}</span>)}</td></tr>)}</tbody></table></div>}</div></>;
}

function CustomerPanel({ c, api, close, openOrders, canEdit, say, saved }: { c: Customer; api: Api; close: () => void; openOrders: (email: string) => void; canEdit: boolean; say?: Say; saved: (tags: string[], note: string) => void }) {
  const [rows, setRows] = useState<Order[] | null>(null), [tags, setTags] = useState(c.tags), [note, setNote] = useState(c.note), [tag, setTag] = useState(""), [busy, setBusy] = useState(false);
  useEffect(() => { setRows(null); api(`/api/admin/orders?page=1&status=&q=${encodeURIComponent(c.email)}`).then((r) => setRows(r.ok ? r.data.orders.filter((o: Order) => o.email.toLowerCase() === c.email) : [])); }, [c.email, api]);
  useEffect(() => { setTags(c.tags); setNote(c.note); }, [c.email]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { const k = (e: KeyboardEvent) => e.key === "Escape" && close(); addEventListener("keydown", k); return () => removeEventListener("keydown", k); }, [close]);
  const addTag = () => { const t = tag.trim().slice(0, 24); if (t && !tags.includes(t) && tags.length < 10) setTags([...tags, t]); setTag(""); };
  const dirty = note !== c.note || tags.join("|") !== c.tags.join("|");
  async function save() {
    setBusy(true);
    const r = await api("/api/admin/customers", { method: "PUT", body: JSON.stringify({ email: c.email, tags, note }) });
    setBusy(false);
    if (r.ok) { saved(r.data.tags ?? tags, note); say?.("Saved."); } else say?.(r.data?.error === "migration_needed" ? "Notes need the latest database update (migration 0022)." : "Could not save.", true);
  }
  return <><div className="ad-scrim" onClick={close} />
    <aside className="ad-drawer" role="dialog" aria-modal="true" aria-label={`Customer ${c.email}`}>
      <header><div><h2>{c.name || c.email}</h2><small>{c.email}{c.phone ? ` · ${c.phone}` : ""}{c.city ? ` · ${[c.city, c.state].filter(Boolean).join(", ")}` : ""}</small></div><button className="ad-btn sm" onClick={close} aria-label="Close" autoFocus>✕</button></header>
      <div className="ad-grid2"><div className="ad-panel ad-kpi"><small>Spent</small><b>{inrPaise(c.spentPaise)}</b><span className="ad-mute">average {inrPaise(c.avgPaise)}</span></div><div className="ad-panel ad-kpi"><small>Orders</small><b>{c.orders}</b><SegPill s={c.segment} /></div></div>
      <p className="ad-mute" style={{ margin: 0 }}>First order {day(c.first)}, latest {day(c.last)}. {c.cod ? `${c.cod} cash on delivery, ${c.online} online` : "All paid online"}. {c.returns ? `${c.returns} return request${c.returns > 1 ? "s" : ""}.` : "No returns."} {c.whatsapp ? "Agreed to WhatsApp updates." : ""}</p>
      <div className="ad-panel"><h3>Tags and private notes</h3>
        <div className="ad-chips" style={{ border: 0 }}>{tags.map((t) => <span key={t} className="ad-pill">{t}{canEdit && <button type="button" aria-label={`Remove ${t}`} onClick={() => setTags(tags.filter((x) => x !== t))} style={{ marginLeft: 6 }}>✕</button>}</span>)}{!tags.length && <span className="ad-mute">No tags yet.</span>}</div>
        {canEdit ? <>
          <div className="ad-tools" style={{ marginTop: 8 }}><input className="ad-in" placeholder="Add a tag, e.g. gift buyer" aria-label="New tag" maxLength={24} value={tag} onChange={(e) => setTag(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addTag(); } }} /><button className="ad-btn sm" onClick={addTag} disabled={!tag.trim()}>Add tag</button></div>
          <textarea className="ad-in" rows={3} maxLength={2000} placeholder="Private note. Only your team sees this." aria-label="Private note" style={{ marginTop: 8 }} value={note} onChange={(e) => setNote(e.target.value)} />
          <div style={{ marginTop: 8 }}><button className="ad-btn sm pri" disabled={busy || !dirty} onClick={save}>{busy ? "Saving…" : "Save tags and note"}</button></div></>
          : note ? <p style={{ whiteSpace: "pre-wrap" }}>{note}</p> : <p className="ad-mute">No note.</p>}
      </div>
      <div className="ad-panel"><h3>Orders</h3>{!rows ? <Sk /> : rows.length === 0 ? <p className="ad-empty">No orders found.</p> : rows.map((o) => <div className="ad-row" key={o.id}><span><b>{o.id}</b> <small className="ad-mute">{when(o.createdAt)} · {itemsText(o)}</small></span><span>{inrPaise(o.totalPaise)} <Pill s={o.status} /></span></div>)}</div>
      <div className="ad-tools"><button className="ad-btn" onClick={() => openOrders(c.email)}>Open in Orders</button><a className="ad-btn" href={`mailto:${c.email}`}>Email</a></div>
    </aside></>;
}
