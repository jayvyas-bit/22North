"use client";
import { useEffect, useMemo, useState } from "react";
import { Download, Mail, MessageCircle, Search, ShoppingBag, Users, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { csvCell } from "./csv";
import { inrPaise } from "../../lib/money";
import { filterCustomers, type Customer, type Segment } from "../../server/customers";
import { can, type Role } from "../../server/permissions";
import type { Api, Order } from "./AdminViews";
import { DataTable, EmptyState, FilterBar, SidePanel, SkeletonRows, StatusPill, useConfirm, type Chip, type Tone } from "./ui";

type Say = (t: string, bad?: boolean) => void;
const SEG: Record<Segment, { label: string; tone: Tone; hint: string }> = {
  new: { label: "New", tone: "neutral", hint: "Ordered once so far." },
  repeat: { label: "Repeat", tone: "info", hint: "Has ordered two or more times." },
  vip: { label: "VIP", tone: "ok", hint: "Ordered three or more times, or is among your biggest spenders." },
  at_risk: { label: "Slipping away", tone: "warn", hint: "Ordered twice or more, but nothing in the last 90 days. A friendly message may bring them back." },
};
const day = (d: string) => new Date(d).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
const SegPill = ({ s }: { s: Segment }) => <StatusPill tone={SEG[s].tone} title={SEG[s].hint}>{SEG[s].label}</StatusPill>;
const ORDER_TONE: Record<string, Tone> = { awaiting_payment: "warn", placed: "info", paid: "info", packed: "warn", shipped: "info", delivered: "ok", cancelled: "bad", refunded: "bad" };
const orderLabel = (s: string) => (s === "awaiting_payment" ? "Awaiting payment" : s[0].toUpperCase() + s.slice(1));
const itemsText = (o: Order) => { const n = o.lines.reduce((a, l) => a + l.qty, 0); return o.lines.length ? `${o.lines[0].name}${o.lines.length > 1 ? ` +${o.lines.length - 1} more` : ""}${n > 1 ? ` (${n} items)` : ""}` : "No items"; };
const when = (d: string) => new Date(d).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
type Sort = "spent" | "last" | "orders";
/** WhatsApp wants digits with the country code; a bare 10-digit Indian number gets 91 in front. */
const waLink = (phone: string, name: string) => { const d = phone.replace(/\D/g, ""); if (d.length < 10) return ""; const n = d.length === 10 ? "91" + d : d; return `https://wa.me/${n}?text=${encodeURIComponent(`Hi ${name.split(" ")[0] || "there"}, this is 22° North. `)}`; };

export function Customers({ api, open, say, role = "owner" }: { api: Api; open: (email: string) => void; say?: Say; role?: Role }) {
  const [who, setWho] = useState<string | null>(null), [q, setQ] = useState(""), [seg, setSeg] = useState<Segment | "all">("all"), [sort, setSort] = useState<Sort>("spent"), [wa, setWa] = useState(false);
  const [d, setD] = useState<{ customers: Customer[]; truncated: boolean; canNote: boolean } | null>(null), [err, setErr] = useState(false);
  const load = () => { setErr(false); api("/api/admin/customers").then((r) => (r.ok ? setD(r.data) : setErr(true))); };
  useEffect(() => { load(); }, [api]); // eslint-disable-line react-hooks/exhaustive-deps
  const counts = useMemo(() => { const c: Record<string, number> = { all: d?.customers.length ?? 0 }; for (const x of d?.customers ?? []) c[x.segment] = (c[x.segment] ?? 0) + 1; return c; }, [d]);
  const list = useMemo(() => {
    const l = filterCustomers(d?.customers ?? [], { q, segment: seg, whatsappOnly: wa });
    return [...l].sort((a, b) => sort === "last" ? (a.last < b.last ? 1 : -1) : sort === "orders" ? b.orders - a.orders || b.spentPaise - a.spentPaise : b.spentPaise - a.spentPaise);
  }, [d, q, seg, wa, sort]);
  if (err) return <EmptyState icon={Users} title="Could not load your customers" hint="Check your connection, then try again." action={<Button onClick={load}>Try again</Button>} />;
  const current = who && d ? d.customers.find((c) => c.email === who) : null;
  const filtered = q.trim() !== "" || seg !== "all" || wa;
  const clear = () => { setQ(""); setSeg("all"); setWa(false); };
  function exportCsv() {
    const head = ["Name", "Email", "Phone", "City", "State", "Orders", "Spent (INR)", "Average order (INR)", "Cash on delivery orders", "Online orders", "Returns", "First order", "Last order", "Segment", "Tags", "Agreed to WhatsApp updates"];
    const rows = list.map((c) => [c.name, c.email, c.phone, c.city, c.state, c.orders, c.spentPaise / 100, c.avgPaise / 100, c.cod, c.online, c.returns, c.first.slice(0, 10), c.last.slice(0, 10), SEG[c.segment].label, c.tags.join("; "), c.whatsapp ? "yes" : "no"]);
    const blob = new Blob(["﻿" + [head, ...rows].map((r) => r.map(csvCell).join(",")).join("\n")], { type: "text/csv" }), a = document.createElement("a");
    a.href = URL.createObjectURL(blob); a.download = `customers-${new Date().toISOString().slice(0, 10)}.csv`; a.click(); URL.revokeObjectURL(a.href);
    say?.(`Exported ${list.length} customers.`);
  }
  const chips: Chip[] = (["all", "new", "repeat", "vip", "at_risk"] as const).map((k) => ({ key: k, label: k === "all" ? "Everyone" : SEG[k].label, count: d ? counts[k] ?? 0 : undefined }));
  const none = d && d.customers.length === 0;
  return <div className="p2c-stack">
    {current && d && <CustomerPanel c={current} api={api} close={() => setWho(null)} openOrders={open} canEdit={can(role, "customers.edit") && d.canNote} say={say} saved={(tags, note) => setD({ ...d, customers: d.customers.map((x) => (x.email === current.email ? { ...x, tags, note } : x)) })} />}
    {!none && <FilterBar
      search={{ value: q, onChange: setQ, placeholder: "Search by name, email or phone", label: "Search customers" }}
      chips={chips} active={seg} onChip={(k) => setSeg(k as Segment | "all")}
      right={<>
        <button type="button" className="adx-chip" aria-pressed={wa} onClick={() => setWa(!wa)} title="Only people who ticked the WhatsApp box at checkout"><MessageCircle size={15} aria-hidden="true" />Agreed to WhatsApp</button>
        <select className="p2c-select" aria-label="Sort customers by" value={sort} onChange={(e) => setSort(e.target.value as Sort)}><option value="spent">Biggest spenders first</option><option value="last">Latest order first</option><option value="orders">Most orders first</option></select>
        <Button variant="outline" onClick={exportCsv} disabled={!list.length}><Download size={15} aria-hidden="true" />Export {list.length || ""} to CSV</Button>
      </>} />}
    {d && !none && seg !== "all" && <p className="p2c-seghint">{SEG[seg].label}: {SEG[seg].hint}</p>}
    <DataTable<Customer> loading={!d} mobileCards rows={list.slice(0, 200)} rowKey={(c) => c.email} onRowClick={(c) => setWho(c.email)} rowLabel={(c) => `Open ${c.name || c.email}`}
      empty={none
        ? <EmptyState icon={Users} title="No customers yet" hint="Everyone who orders shows up here on their own, with what they bought and when. Take a phone or WhatsApp order from New order to see how it looks." />
        : <EmptyState icon={Search} title={q.trim() ? `No one matches "${q.trim()}"` : "No one fits these filters"} hint="Try a shorter search, another type of customer, or turn off the WhatsApp filter." action={filtered ? <Button variant="outline" onClick={clear}><X size={15} aria-hidden="true" />Clear search and filters</Button> : undefined} />}
      columns={[
        { key: "n", header: "Customer", primary: true, render: (c) => c.name ? <><b>{c.name}</b><small className="p2c-sub">{c.email}</small></> : <b>{c.email}</b> },
        { key: "c", header: "City", render: (c) => c.city || "Not given" },
        { key: "o", header: "Orders", num: true, render: (c) => c.orders },
        { key: "s", header: "Spent", num: true, render: (c) => inrPaise(c.spentPaise) },
        { key: "l", header: "Last order", render: (c) => day(c.last) },
        { key: "t", header: "Type", hideLabel: true, render: (c) => <span className="p2c-tags"><SegPill s={c.segment} />{c.tags.slice(0, 2).map((t) => <span key={t} className="p2c-tag">{t}</span>)}</span> },
      ]} />
    {d && list.length > 200 && <p className="adx-note">Showing the first 200 of {list.length}. Search to narrow it down, or export to CSV for the full list.{d.truncated ? " Based on your latest 20,000 orders." : ""}</p>}
    {!d && <span className="sr-only" role="status">Loading customers</span>}
  </div>;
}

type RitualData = { balancePaise: number; lots: { remainingPaise: number; expiresAt: string }[]; adjustments: { paise: number; reason: string; by: string; at: string }[]; days: number };
/** North Rituals for one customer: what they hold, when it lapses, and a way to add or take some back. */
function Rituals({ email, api, canEdit, say }: { email: string; api: Api; canEdit: boolean; say?: Say }) {
  const ask = useConfirm();
  const [d, setD] = useState<RitualData | null>(null), [bad, setBad] = useState(false), [amt, setAmt] = useState(""), [why, setWhy] = useState(""), [busy, setBusy] = useState(false);
  const load = () => api(`/api/admin/rituals?email=${encodeURIComponent(email)}`).then((r) => { if (r.ok) { setD(r.data); setBad(false); } else setBad(true); });
  useEffect(() => { setD(null); setAmt(""); setWhy(""); load(); }, [email]); // eslint-disable-line react-hooks/exhaustive-deps
  const n = Number(amt), valid = Number.isInteger(n) && n !== 0 && Math.abs(n) <= 5000 && why.trim().length >= 3;
  async function apply() {
    if (!valid || !ask(`${n > 0 ? "Add" : "Take back"} ${Math.abs(n)} North Rituals ${n > 0 ? "for" : "from"} ${email}?`)) return;
    setBusy(true);
    const r = await api("/api/admin/rituals", { method: "POST", body: JSON.stringify({ email, rupees: n, reason: why.trim() }) });
    setBusy(false);
    if (r.ok) { say?.(r.data.appliedPaise === 0 ? "Nothing to take back: they have no Rituals left." : "North Rituals updated."); setAmt(""); setWhy(""); load(); } else say?.("Could not update. The latest database update (migration 0025) may be missing.", true);
  }
  return <section aria-labelledby="p2c-nr"><h3 id="p2c-nr" className="p2c-h">North Rituals</h3>
    {bad ? <p className="p2c-mute">Could not load their Rituals.</p> : !d ? <SkeletonRows rows={2} cols={2} /> : <>
      <p className="p2c-facts"><b>{d.balancePaise / 100}</b> to spend{d.lots.length ? `. ${d.lots.map((l) => `${l.remainingPaise / 100} until ${day(l.expiresAt)}`).join(", ")}.` : "."} Rituals are earned when an order is delivered, and taken back if it is refunded in full.</p>
      {d.adjustments.length > 0 && <ul className="p2c-hist">{d.adjustments.slice(0, 5).map((a, i) => <li key={i}><div><b>{a.paise > 0 ? "+" : "−"}{Math.abs(a.paise) / 100}</b><small className="p2c-sub">{a.reason}{a.by && a.by !== "system" ? `, by ${a.by}` : ""}</small></div><div className="p2c-hist-r"><small className="p2c-sub">{day(a.at)}</small></div></li>)}</ul>}
      {canEdit && <div className="p2c-addtag">
        <input className="p2c-input" type="number" inputMode="numeric" placeholder="+100 or -100" aria-label="Rituals to add or take back" value={amt} onChange={(e) => setAmt(e.target.value)} style={{ maxWidth: 130 }} />
        <input className="p2c-input" placeholder="Reason (the customer sees this in their history)" aria-label="Reason" maxLength={120} value={why} onChange={(e) => setWhy(e.target.value)} />
        <Button variant="outline" onClick={apply} disabled={!valid || busy}>{busy ? "Saving..." : "Apply"}</Button></div>}
      {canEdit && <p className="p2c-mute">Added Rituals last {d.days} days. Use a minus to take some back.</p>}
    </>}
  </section>;
}

function CustomerPanel({ c, api, close, openOrders, canEdit, say, saved }: { c: Customer; api: Api; close: () => void; openOrders: (email: string) => void; canEdit: boolean; say?: Say; saved: (tags: string[], note: string) => void }) {
  const ask = useConfirm();
  const [rows, setRows] = useState<Order[] | null>(null), [tags, setTags] = useState(c.tags), [note, setNote] = useState(c.note), [tag, setTag] = useState(""), [busy, setBusy] = useState(false);
  useEffect(() => { setRows(null); api(`/api/admin/orders?page=1&status=&q=${encodeURIComponent(c.email)}`).then((r) => setRows(r.ok ? r.data.orders.filter((o: Order) => o.email.toLowerCase() === c.email) : [])); }, [c.email, api]);
  useEffect(() => { setTags(c.tags); setNote(c.note); }, [c.email]); // eslint-disable-line react-hooks/exhaustive-deps
  const addTag = () => { const t = tag.trim().slice(0, 24); if (t && !tags.includes(t) && tags.length < 10) setTags([...tags, t]); setTag(""); };
  const dirty = note !== c.note || tags.join("|") !== c.tags.join("|");
  async function save() {
    setBusy(true);
    const r = await api("/api/admin/customers", { method: "PUT", body: JSON.stringify({ email: c.email, tags, note }) });
    setBusy(false);
    if (r.ok) { saved(r.data.tags ?? tags, note); say?.("Customer notes saved."); } else say?.(r.data?.error === "migration_needed" ? "Notes need the latest database update (migration 0022)." : "Could not save. Try again.", true);
  }
  const place = [c.city, c.state].filter(Boolean).join(", "), wl = c.phone ? waLink(c.phone, c.name) : "";
  const payNote = c.cod ? `${c.cod} cash on delivery, ${c.online} online` : "All paid online";
  return <SidePanel open onOpenChange={(o) => { if (!o && (!dirty || ask("You have unsaved changes to this customer. Close without saving?"))) close(); }} title={c.name || c.email} subtitle={[c.name ? c.email : "", c.phone, place].filter(Boolean).join(" · ")} status={<SegPill s={c.segment} />}
    footer={<>
      <Button onClick={() => openOrders(c.email)}><ShoppingBag size={15} aria-hidden="true" />View orders</Button>
      {wl && <Button variant="outline" asChild><a href={wl} target="_blank" rel="noreferrer"><MessageCircle size={15} aria-hidden="true" />WhatsApp</a></Button>}
      <Button variant="outline" asChild><a href={`mailto:${c.email}`}><Mail size={15} aria-hidden="true" />Email</a></Button>
    </>}>
    <div className="p2c-pstack">
      <div className="adx-stats"><div className="adx-stat"><span className="adx-stat-label">Spent</span><b className="adx-stat-value">{inrPaise(c.spentPaise)}</b><span className="adx-stat-sub">average {inrPaise(c.avgPaise)}</span></div>
        <div className="adx-stat"><span className="adx-stat-label">Orders</span><b className="adx-stat-value">{c.orders}</b><span className="adx-stat-sub">{c.returns ? `${c.returns} return request${c.returns > 1 ? "s" : ""}` : "No returns"}</span></div></div>
      <p className="p2c-facts">First order {day(c.first)}, latest {day(c.last)}. {payNote}.{c.whatsapp ? " Agreed to WhatsApp updates." : ""}{SEG[c.segment].hint ? ` ${SEG[c.segment].label}: ${SEG[c.segment].hint}` : ""}</p>
      <section aria-labelledby="p2c-tn"><h3 id="p2c-tn" className="p2c-h">Tags and private note</h3>
        <div className="p2c-tags">{tags.map((t) => <span key={t} className="p2c-tag">{t}{canEdit && <button type="button" aria-label={`Remove tag ${t}`} onClick={() => setTags(tags.filter((x) => x !== t))}><X size={12} aria-hidden="true" /></button>}</span>)}{!tags.length && <span className="p2c-mute">No tags yet. Tags like &quot;gift buyer&quot; help you find people later.</span>}</div>
        {canEdit ? <>
          <div className="p2c-addtag"><input className="p2c-input" placeholder="Add a tag, then press Enter" aria-label="New tag" maxLength={24} value={tag} onChange={(e) => setTag(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addTag(); } }} /><Button variant="outline" onClick={addTag} disabled={!tag.trim()}>Add tag</Button></div>
          <textarea className="p2c-input p2c-ta" rows={3} maxLength={2000} placeholder="Private note. Only your team sees this." aria-label="Private note" value={note} onChange={(e) => setNote(e.target.value)} />
          <div><Button disabled={busy || !dirty} onClick={save}>{busy ? "Saving..." : dirty ? "Save tags and note" : "Saved"}</Button></div></>
          : note ? <p className="p2c-note">{note}</p> : <p className="p2c-mute">No note.</p>}
      </section>
      <Rituals email={c.email} api={api} canEdit={canEdit} say={say} />
      <section aria-labelledby="p2c-oh"><h3 id="p2c-oh" className="p2c-h">Order history</h3>
        {!rows ? <SkeletonRows rows={3} cols={2} /> : rows.length === 0 ? <p className="p2c-mute">No orders found for this email.</p>
          : <ul className="p2c-hist">{rows.map((o) => <li key={o.id}><div><b>{o.id}</b><small className="p2c-sub">{when(o.createdAt)}, {itemsText(o)}</small></div><div className="p2c-hist-r"><b>{inrPaise(o.totalPaise)}</b><StatusPill tone={ORDER_TONE[o.status] ?? "neutral"}>{orderLabel(o.status)}</StatusPill></div></li>)}</ul>}
      </section>
    </div>
  </SidePanel>;
}
