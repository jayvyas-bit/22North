"use client";
import { useEffect, useMemo, useState } from "react";
import { csvCell } from "./csv";
import { inrPaise } from "../../lib/money";
import OrderTools from "./OrderTools";

export type Order = { id: string; status: string; method: "online" | "cod"; email: string; totalPaise: number; subtotalPaise: number; discountPaise?: number; couponCode?: string; shippingPaise: number; codFeePaise: number; trackingRef: string | null; note?: string; createdAt: string; lines: { name: string; option: string; qty: number; unitPaise: number }[] };
export type Api = (path: string, init?: RequestInit) => Promise<{ ok: boolean; status: number; data: any }>;
type Say = (t: string, bad?: boolean) => void;

const STATUSES = ["placed", "paid", "packed", "shipped", "delivered", "cancelled", "refunded"];
const TONE: Record<string, string> = { awaiting_payment: "warn", placed: "info", paid: "info", packed: "warn", shipped: "info", delivered: "ok", cancelled: "bad", refunded: "bad" };
const LABEL = (s: string) => s === "awaiting_payment" ? "Awaiting payment" : s[0].toUpperCase() + s.slice(1);
const Pill = ({ s }: { s: string }) => <span className={"ad-pill " + (TONE[s] ?? "")}>{LABEL(s)}</span>;
const REVENUE = ["placed", "paid", "packed", "shipped", "delivered"]; // orders that count as sales
const when = (d: string) => new Date(d).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
const day = (d: Date) => d.toISOString().slice(0, 10);

export function Dashboard({ rows, api, go }: { rows: Order[]; api: Api; go: (t: any) => void }) {
  const [low, setLow] = useState<{ name: string; scent: number; onHand: number }[]>([]);
  useEffect(() => { api("/api/admin/inventory").then((r) => r.ok && setLow(r.data.items.filter((i: any) => i.onHand !== null && i.onHand <= 5).sort((a: any, b: any) => a.onHand - b.onHand))); }, [api]);
  const s = useMemo(() => {
    const now = Date.now(), D = 86_400_000;
    const sales = rows.filter((o) => REVENUE.includes(o.status));
    const inRange = (a: number, b: number) => sales.filter((o) => { const t = now - new Date(o.createdAt).getTime(); return t >= a * D && t < b * D; });
    const cur = inRange(0, 30), prev = inRange(30, 60);
    const sum = (x: Order[]) => x.reduce((n, o) => n + o.totalPaise, 0);
    const bars = Array.from({ length: 14 }, (_, i) => { const d = new Date(now - (13 - i) * D); const k = day(d); return { label: d.getDate(), v: sum(sales.filter((o) => day(new Date(o.createdAt)) === k)) }; });
    return { rev: sum(cur), prevRev: sum(prev), n: cur.length, prevN: prev.length, aov: cur.length ? Math.round(sum(cur) / cur.length) : 0, bars, max: Math.max(1, ...bars.map((b) => b.v)),
      toShip: rows.filter((o) => ["paid", "placed"].includes(o.status) && !o.trackingRef).length, inTransit: rows.filter((o) => o.status === "shipped" || (o.status === "packed" && o.trackingRef)).length,
      awaiting: rows.filter((o) => o.status === "awaiting_payment").length, cod: cur.filter((o) => o.method === "cod").length };
  }, [rows]);
  const delta = (a: number, b: number) => b === 0 ? (a > 0 ? "new" : "") : `${a >= b ? "▲" : "▼"} ${Math.abs(Math.round(((a - b) / b) * 100))}% vs previous 30 days`;
  const K = ({ l, v, d }: { l: string; v: string; d?: string }) => <div className="ad-panel ad-kpi"><small>{l}</small><b>{v}</b><span className={d?.startsWith("▼") ? "ad-down" : "ad-up"}>{d}</span></div>;
  return <>
    <div className="ad-grid4"><K l="Revenue, last 30 days" v={inrPaise(s.rev)} d={delta(s.rev, s.prevRev)} /><K l="Orders, last 30 days" v={String(s.n)} d={delta(s.n, s.prevN)} /><K l="Average order" v={inrPaise(s.aov)} /><K l="Cash on delivery share" v={s.n ? Math.round((s.cod / s.n) * 100) + "%" : "0%"} /></div>
    <div className="ad-grid2">
      <div className="ad-panel"><h3>Revenue, last 14 days</h3><div className="ad-bars">{s.bars.map((b, i) => <div key={i} title={inrPaise(b.v)}><i style={{ height: `${(b.v / s.max) * 100}%` }} />{b.label}</div>)}</div></div>
      <div className="ad-panel"><h3>Needs attention</h3>
        <div className="ad-row"><span>Ready to ship</span><button className="ad-btn sm" onClick={() => go("orders")}>{s.toShip}</button></div>
        <div className="ad-row"><span>In transit</span><b>{s.inTransit}</b></div>
        <div className="ad-row"><span>Waiting for payment</span><b>{s.awaiting}</b></div>
        <h3 style={{ marginTop: 14 }}>Low stock</h3>
        {low.length === 0 ? <p style={{ margin: 0 }} className="ad-empty">Nothing low.</p> : low.map((l, i) => <div className="ad-row" key={i}><span>{l.name} #{l.scent}</span><span className={"ad-pill " + (l.onHand === 0 ? "bad" : "warn")}>{l.onHand === 0 ? "Sold out" : l.onHand + " left"}</span></div>)}
      </div>
    </div>
    <div className="ad-panel"><h3>Latest orders</h3><OrderTable rows={rows.slice(0, 6)} onOpen={() => go("orders")} /></div>
  </>;
}

function OrderTable({ rows, onOpen }: { rows: Order[]; onOpen: (o: Order) => void }) {
  if (!rows.length) return <p className="ad-empty">No orders yet.</p>;
  return <div className="ad-tablewrap"><table><thead><tr><th>Order</th><th>Date</th><th>Customer</th><th>Total</th><th>Payment</th><th>Status</th></tr></thead>
    <tbody>{rows.map((o) => <tr key={o.id} className="click" onClick={() => onOpen(o)}><td><b>{o.id}</b></td><td>{when(o.createdAt)}</td><td>{o.email}</td><td>{inrPaise(o.totalPaise)}</td><td>{o.method === "cod" ? "COD" : "Online"}</td><td><Pill s={o.status} /></td></tr>)}</tbody></table></div>;
}

export function Orders({ rows, api, reload, say, initialQ }: { rows: Order[]; api: Api; reload: () => void; say: Say; initialQ: string }) {
  const [f, setF] = useState("all"), [q, setQ] = useState(initialQ), [open, setOpen] = useState<string | null>(null);
  const counts = useMemo(() => { const c: Record<string, number> = { all: rows.length, ship: rows.filter((o) => ["paid", "placed"].includes(o.status) && !o.trackingRef).length }; for (const o of rows) c[o.status] = (c[o.status] ?? 0) + 1; return c; }, [rows]);
  const shown = rows.filter((o) => (f === "all" || (f === "ship" ? ["paid", "placed"].includes(o.status) && !o.trackingRef : o.status === f)) && (!q || (o.id + o.email + (o.trackingRef ?? "")).toLowerCase().includes(q.toLowerCase())));
  const csv = () => {
    const lines = [["Order", "Date", "Email", "Method", "Status", "Items", "Total", "Tracking"], ...shown.map((o) => [o.id, o.createdAt, o.email, o.method, o.status, o.lines.map((l) => `${l.name} x${l.qty}`).join("; "), String(o.totalPaise / 100), o.trackingRef ?? ""])];
    const blob = new Blob([lines.map((r) => r.map(csvCell).join(",")).join("\n")], { type: "text/csv" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "orders.csv"; a.click();
  };
  const cur = rows.find((o) => o.id === open) ?? null;
  const chips: [string, string][] = [["all", "All"], ["ship", "To ship"], ["awaiting_payment", "Awaiting payment"], ...STATUSES.map((s): [string, string] => [s, LABEL(s)])];
  return <>
    <div className="ad-tools"><input className="ad-in" placeholder="Search order, email or tracking" aria-label="Search orders" value={q} onChange={(e) => setQ(e.target.value)} /><button className="ad-btn" onClick={csv}>Export CSV</button></div>
    <div className="ad-chips">{chips.filter(([k]) => k === "all" || counts[k]).map(([k, l]) => <button key={k} className="ad-chip" aria-pressed={f === k} onClick={() => setF(k)}>{l} {counts[k] ?? 0}</button>)}</div>
    <div className="ad-panel"><OrderTable rows={shown} onOpen={(o) => setOpen(o.id)} /></div>
    {cur && <Drawer o={cur} api={api} reload={reload} say={say} close={() => setOpen(null)} />}
  </>;
}

function Drawer({ o, api, reload, say, close }: { o: Order; api: Api; reload: () => void; say: Say; close: () => void }) {
  const [addr, setAddr] = useState<any>(null), [busy, setBusy] = useState(false);
  useEffect(() => { setAddr(null); api(`/api/admin/orders?address=${o.id}`).then((r) => r.ok && setAddr(r.data.address)); }, [o.id, api]);
  useEffect(() => { const k = (e: KeyboardEvent) => e.key === "Escape" && close(); addEventListener("keydown", k); return () => removeEventListener("keydown", k); }, [close]);
  async function patch(body: object, okMsg: string) {
    setBusy(true);
    const r = await api("/api/admin/orders", { method: "PATCH", body: JSON.stringify({ id: o.id, ...body }) });
    setBusy(false);
    if (r.ok) say(okMsg); else { const e = r.data?.error; say(e === "courier_not_configured" ? "Delhivery is not set up yet." : e === "courier_failed" ? `Delhivery refused it: ${r.data.detail ?? "no detail"}` : e === "no_shipment" ? "There is no shipment to cancel." : e === "not_ready" ? "Only paid or placed orders can be shipped." : e === "already_shipped" ? "Already has a shipment." : "That did not work.", true); }
    reload();
  }
  const [note, setNote] = useState(o.note ?? "");
  useEffect(() => { setNote(o.note ?? ""); }, [o.id, o.note]);
  const canShip = !o.trackingRef && ["paid", "placed", "packed"].includes(o.status);
  const canRefund = o.method === "online" && ["paid", "packed", "shipped", "delivered", "cancelled"].includes(o.status);
  const canCancel = !!o.trackingRef && ["packed", "shipped"].includes(o.status);
  return <>
    <div className="ad-scrim" onClick={close} />
    <aside className="ad-drawer" role="dialog" aria-label={`Order ${o.id}`}>
      <header><div><h2>{o.id}</h2><small>{when(o.createdAt)} · {o.method === "cod" ? "Cash on delivery" : "Paid online"}</small></div><button className="ad-btn sm" onClick={close} aria-label="Close">✕</button></header>
      <div><label className="ad-lab" htmlFor="ad-st" style={{ marginTop: 0 }}>Status</label>
        <select id="ad-st" className="ad-in" value={o.status} disabled={busy} onChange={(e) => patch({ status: e.target.value }, "Status updated.")}>{[...new Set([o.status, ...STATUSES])].map((s) => <option key={s} value={s}>{LABEL(s)}</option>)}</select>
        <p style={{ color: "var(--ad-mute)", margin: "6px 0 0", fontSize: 12 }}>Setting Shipped emails the customer. Cancelling puts the stock back.</p></div>
      <div className="ad-panel"><h3>Items</h3>{o.lines.map((l, i) => <div className="ad-row" key={i}><span>{l.name} × {l.qty}</span><span>{inrPaise(l.unitPaise * l.qty)}</span></div>)}<hr style={{ border: 0, borderTop: "1px solid var(--ad-line)" }} />
        <div className="ad-row"><span>Subtotal</span><span>{inrPaise(o.subtotalPaise)}</span></div>{!!o.discountPaise && <div className="ad-row"><span>Discount{o.couponCode ? ` (${o.couponCode})` : ""}</span><span>-{inrPaise(o.discountPaise)}</span></div>}<div className="ad-row"><span>Shipping</span><span>{o.shippingPaise ? inrPaise(o.shippingPaise) : "Free"}</span></div>
        {o.codFeePaise > 0 && <div className="ad-row"><span>COD fee</span><span>{inrPaise(o.codFeePaise)}</span></div>}<div className="ad-row"><b>Total</b><b>{inrPaise(o.totalPaise)}</b></div></div>
      <div className="ad-panel"><h3>Customer</h3><div>{o.email}</div>
        {addr ? <p style={{ margin: "8px 0 0" }}>{addr.name} · {addr.phone}<br />{[addr.line1, addr.line2, addr.city, addr.state, addr.pincode].filter(Boolean).join(", ")}</p> : <p className="ad-empty" style={{ padding: 8 }}>Loading address…</p>}</div>
      <OrderTools o={o} addr={addr} api={api} say={say} reload={reload} />
      <div className="ad-panel"><h3>Internal note</h3><p style={{ margin: "0 0 8px", color: "var(--ad-mute)", fontSize: 12 }}>Only you and your team see this. The customer never does.</p>
        <textarea className="ad-in" rows={3} maxLength={2000} aria-label="Internal note" value={note} onChange={(e) => setNote(e.target.value)} />
        <div style={{ marginTop: 8 }}><button className="ad-btn sm" disabled={busy || note === (o.note ?? "")} onClick={() => patch({ note }, "Note saved.")}>Save note</button></div></div>
      <div className="ad-panel"><h3>Shipping</h3>
        {o.trackingRef ? <div className="ad-row"><span>Tracking (AWB)</span><b>{o.trackingRef}</b></div> : <p style={{ margin: "0 0 8px", color: "var(--ad-mute)" }}>No shipment yet.</p>}
        <div className="ad-tools">{canShip && <button className="ad-btn pri" disabled={busy} onClick={() => patch({ action: "ship" }, "Shipment created with Delhivery.")}>Ship with Delhivery</button>}
          {canCancel && <button className="ad-btn bad" disabled={busy} onClick={() => window.confirm(`Cancel the Delhivery shipment ${o.trackingRef}?`) && patch({ action: "cancel_shipment" }, "Shipment cancelled.")}>Cancel shipment</button>}
          {canRefund && <button className="ad-btn bad" disabled={busy} onClick={() => window.confirm(`Refund ${inrPaise(o.totalPaise)} to the customer for ${o.id}? This cannot be undone.`) && patch({ action: "refund" }, "Refund sent. The customer has been emailed.")}>Refund {inrPaise(o.totalPaise)}</button>}
          <a className="ad-btn" href={`/track?id=${o.id}`} target="_blank" rel="noreferrer">Customer tracking page ↗</a>
          <a className="ad-btn" href={`/invoice/${o.id}?email=${encodeURIComponent(o.email)}`} target="_blank" rel="noreferrer">Invoice ↗</a></div></div>
    </aside>
  </>;
}

export function Customers({ rows, open }: { rows: Order[]; open: (email: string) => void }) {
  const [q, setQ] = useState("");
  const list = useMemo(() => {
    const m = new Map<string, { email: string; n: number; spent: number; last: string }>();
    for (const o of rows) { const k = o.email.toLowerCase(); const c = m.get(k) ?? { email: k, n: 0, spent: 0, last: o.createdAt };
      c.n++; if (REVENUE.includes(o.status)) c.spent += o.totalPaise; if (o.createdAt > c.last) c.last = o.createdAt; m.set(k, c); }
    return [...m.values()].sort((a, b) => b.spent - a.spent);
  }, [rows]);
  const shown = list.filter((c) => c.email.includes(q.toLowerCase()));
  return <><div className="ad-tools"><input className="ad-in" placeholder="Search by email" aria-label="Search customers" value={q} onChange={(e) => setQ(e.target.value)} /><span style={{ color: "var(--ad-mute)" }}>{list.length} customers, {list.filter((c) => c.n > 1).length} repeat</span></div>
    <div className="ad-panel">{shown.length === 0 ? <p className="ad-empty">No customers yet.</p> : <div className="ad-tablewrap"><table><thead><tr><th>Email</th><th>Orders</th><th>Spent</th><th>Last order</th></tr></thead>
      <tbody>{shown.map((c) => <tr key={c.email} className="click" onClick={() => open(c.email)}><td>{c.email}</td><td>{c.n}{c.n > 1 && <> <span className="ad-pill ok">repeat</span></>}</td><td>{inrPaise(c.spent)}</td><td>{when(c.last)}</td></tr>)}</tbody></table></div>}</div></>;
}

type Item = { key: string; name: string; type: string; scent: number; scentName?: string; pricePaise: number; onHand: number | null; waiting: number };
export function Inventory({ api, say }: { api: Api; say: Say }) {
  const [items, setItems] = useState<Item[] | null>(null), [q, setQ] = useState(""), [only, setOnly] = useState<"all" | "attention">("all");
  const load = () => api("/api/admin/inventory").then((r) => r.ok && setItems(r.data.items));
  useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  async function save(key: string, onHand: number | null) {
    const r = await api("/api/admin/inventory", { method: "PATCH", body: JSON.stringify({ key, onHand }) });
    say(r.ok ? "Stock saved." : "Could not save stock.", !r.ok); load();
  }
  if (!items) return <p className="ad-empty">Loading…</p>;
  const low = (i: Item) => i.onHand !== null && i.onHand <= 5;
  const list = items.filter((i) => (!q.trim() || `${i.name} ${i.scentName ?? ""} ${i.type}`.toLowerCase().includes(q.trim().toLowerCase())) && (only === "all" || low(i) || i.waiting > 0));
  const tracked = items.filter((i) => i.onHand !== null);
  return <div>
    <div className="ad-kpis">
      <div className="ad-kpi"><small>Options tracked</small><b>{tracked.length}</b><small>of {items.length}</small></div>
      <div className="ad-kpi"><small>Low stock (5 or fewer)</small><b>{tracked.filter((i) => i.onHand! > 0 && i.onHand! <= 5).length}</b></div>
      <div className="ad-kpi"><small>Sold out</small><b>{tracked.filter((i) => i.onHand === 0).length}</b></div>
      <div className="ad-kpi"><small>Customers waiting</small><b>{items.reduce((n, i) => n + i.waiting, 0)}</b></div>
    </div>
    <div className="ad-tools" style={{ margin: "12px 0" }}>
      <input className="ad-in" placeholder="Search product or fragrance" aria-label="Search stock" value={q} onChange={(e) => setQ(e.target.value)} />
      <button className={"ad-btn sm" + (only === "all" ? " pri" : "")} onClick={() => setOnly("all")}>All</button>
      <button className={"ad-btn sm" + (only === "attention" ? " pri" : "")} onClick={() => setOnly("attention")}>Needs attention</button>
    </div>
    <div className="ad-panel"><p style={{ marginTop: 0, color: "var(--ad-mute)" }}>Type how many you have and click away to save. An option with no number is made to order and never sells out. When a sold-out item is restocked, everyone waiting gets an email.</p>
      {list.length === 0 ? <p className="ad-empty">Nothing matches.</p> : <div className="ad-tablewrap"><table><thead><tr><th>Product</th><th>Option</th><th>Price</th><th>In stock</th><th>Waiting</th><th /></tr></thead>
        <tbody>{list.map((i) => <tr key={i.key}><td>{i.name}<br /><small style={{ color: "var(--ad-mute)" }}>{i.type}</small></td><td>{i.scentName ?? (i.scent ? `Scent ${i.scent}` : "Standard")}</td><td>{inrPaise(i.pricePaise)}</td>
          <td>{i.onHand === null ? <span className="ad-pill">Made to order</span> : <span className="ad-stk"><button className="ad-btn sm" aria-label={`One less ${i.name}`} disabled={i.onHand === 0} onClick={() => save(i.key, i.onHand! - 1)}>−</button><input className="ad-in" style={{ width: 70 }} type="number" min={0} defaultValue={i.onHand} key={i.onHand} aria-label={`Stock for ${i.name}`} onBlur={(e) => { const n = Number(e.target.value); if (Number.isInteger(n) && n >= 0 && n !== i.onHand) save(i.key, n); }} /><button className="ad-btn sm" aria-label={`One more ${i.name}`} onClick={() => save(i.key, i.onHand! + 1)}>+</button></span>}
            {i.onHand === 0 && <> <span className="ad-pill bad">Sold out</span></>}{i.onHand !== null && i.onHand > 0 && i.onHand <= 5 && <> <span className="ad-pill warn">Low</span></>}</td>
          <td>{i.waiting || "–"}</td><td>{i.onHand === null ? <button className="ad-btn sm" onClick={() => save(i.key, 0)}>Track stock</button> : <button className="ad-btn sm" onClick={() => save(i.key, null)}>Stop tracking</button>}</td></tr>)}</tbody></table></div>}</div></div>;
}

export function Messages({ api, say }: { api: Api; say: Say }) {
  const [rows, setRows] = useState<{ id: number; name: string; email: string; message: string; handled: boolean; createdAt: string }[] | null>(null);
  const [showDone, setShowDone] = useState(false);
  const load = () => api("/api/admin/messages").then((r) => r.ok && setRows(r.data.messages));
  useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  async function mark(id: number, handled: boolean) { const r = await api("/api/admin/messages", { method: "PATCH", body: JSON.stringify({ id, handled }) }); if (!r.ok) say("Could not update.", true); load(); }
  async function del(id: number) { if (!window.confirm("Delete this message for good?")) return; const r = await api("/api/admin/messages", { method: "DELETE", body: JSON.stringify({ id }) }); say(r.ok ? "Deleted." : "Could not delete.", !r.ok); load(); }
  if (!rows) return <p className="ad-empty">Loading…</p>;
  const open = rows.filter((m) => !m.handled), list = showDone ? rows : open;
  return <div>
    <div className="ad-tools"><span>{open.length} to answer</span><button className="ad-btn sm" onClick={() => setShowDone(!showDone)}>{showDone ? "Hide answered" : "Show answered"}</button></div>
    {list.length === 0 ? <p className="ad-empty">{rows.length ? "All answered." : "No messages yet. Messages from the Contact page land here."}</p>
      : list.map((m) => <div className="ad-panel" key={m.id} style={{ marginTop: 12 }}>
        <div className="ad-row"><b>{m.name} <small>T-{String(m.id).padStart(4, "0")}</small></b><small>{when(m.createdAt)}</small></div>
        <p style={{ whiteSpace: "pre-wrap", margin: "8px 0" }}>{m.message}</p>
        <div className="ad-tools"><a className="ad-btn sm pri" href={`mailto:${m.email}?subject=${encodeURIComponent(`Re: your message to 22° North (T-${String(m.id).padStart(4, "0")})`)}`}>Reply to {m.email}</a>
          <button className="ad-btn sm" onClick={() => mark(m.id, !m.handled)}>{m.handled ? "Mark as open" : "Mark as answered"}</button>
          <button className="ad-btn sm bad" onClick={() => del(m.id)}>Delete</button></div>
      </div>)}
  </div>;
}
type Coupon = { code: string; kind: "percent" | "flat"; value: number; min_subtotal_rupees: number; max_uses: number | null; used: number; expires_at: string | null; active: boolean };
export function Coupons({ api, say }: { api: Api; say: Say }) {
  const [rows, setRows] = useState<Coupon[] | null>(null);
  const [f, setF] = useState({ code: "", kind: "percent", value: "", min: "", max: "", expires: "" });
  const load = () => api("/api/admin/coupons").then((r) => r.ok && setRows(r.data.coupons));
  useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  async function add(e: React.FormEvent) {
    e.preventDefault();
    const body = { code: f.code, kind: f.kind, value: Number(f.value), minSubtotalRupees: f.min ? Number(f.min) : 0, maxUses: f.max ? Number(f.max) : null, expiresAt: f.expires ? new Date(f.expires + "T23:59:59+05:30").toISOString() : null };
    const r = await api("/api/admin/coupons", { method: "POST", body: JSON.stringify(body) });
    if (r.ok) { say("Code created."); setF({ code: "", kind: "percent", value: "", min: "", max: "", expires: "" }); load(); }
    else say(r.data?.error === "exists" ? "That code already exists." : "Check the fields. Codes are 3 to 24 letters or numbers, percent is 1 to 100.", true);
  }
  async function toggle(c: Coupon) { const r = await api("/api/admin/coupons", { method: "PATCH", body: JSON.stringify({ code: c.code, active: !c.active }) }); if (!r.ok) say("Could not update.", true); load(); }
  async function del(c: Coupon) { if (!window.confirm(`Delete ${c.code}? Past orders keep their discount.`)) return; const r = await api("/api/admin/coupons", { method: "DELETE", body: JSON.stringify({ code: c.code }) }); say(r.ok ? "Deleted." : "Could not delete.", !r.ok); load(); }
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value });
  return <div>
    <form className="ad-panel" onSubmit={add}><h3>New discount code</h3>
      <div className="ad-grid2">
        <div><label className="ad-lab" htmlFor="cp-code">Code</label><input id="cp-code" className="ad-in" value={f.code} onChange={set("code")} placeholder="WELCOME10" maxLength={24} required /></div>
        <div><label className="ad-lab" htmlFor="cp-kind">Type</label><select id="cp-kind" className="ad-in" value={f.kind} onChange={set("kind")}><option value="percent">Percent off</option><option value="flat">Rupees off</option></select></div>
        <div><label className="ad-lab" htmlFor="cp-val">{f.kind === "percent" ? "Percent" : "Rupees"}</label><input id="cp-val" className="ad-in" type="number" min={1} max={f.kind === "percent" ? 100 : 100000} value={f.value} onChange={set("value")} required /></div>
        <div><label className="ad-lab" htmlFor="cp-min">Minimum order, rupees (optional)</label><input id="cp-min" className="ad-in" type="number" min={0} value={f.min} onChange={set("min")} /></div>
        <div><label className="ad-lab" htmlFor="cp-max">Total uses allowed (optional)</label><input id="cp-max" className="ad-in" type="number" min={1} value={f.max} onChange={set("max")} /></div>
        <div><label className="ad-lab" htmlFor="cp-exp">Last day (optional)</label><input id="cp-exp" className="ad-in" type="date" value={f.expires} onChange={set("expires")} /></div>
      </div>
      <div style={{ marginTop: 12 }}><button className="ad-btn pri">Create code</button></div></form>
    <div className="ad-panel" style={{ marginTop: 12 }}>{!rows ? <p className="ad-empty">Loading…</p> : rows.length === 0 ? <p className="ad-empty">No codes yet.</p>
      : <div className="ad-tablewrap"><table><thead><tr><th>Code</th><th>Takes off</th><th>Minimum</th><th>Used</th><th>Ends</th><th>Status</th><th /></tr></thead>
        <tbody>{rows.map((c) => { const over = c.max_uses !== null && c.used >= c.max_uses, gone = !!c.expires_at && new Date(c.expires_at) <= new Date();
          return <tr key={c.code}><td><b>{c.code}</b></td><td>{c.kind === "percent" ? `${c.value}%` : inrPaise(c.value * 100)}</td><td>{c.min_subtotal_rupees ? inrPaise(c.min_subtotal_rupees * 100) : "–"}</td>
            <td>{c.used}{c.max_uses !== null ? ` of ${c.max_uses}` : ""}</td><td>{c.expires_at ? when(c.expires_at) : "–"}</td>
            <td>{!c.active ? <span className="ad-pill">Off</span> : over ? <span className="ad-pill warn">Used up</span> : gone ? <span className="ad-pill warn">Ended</span> : <span className="ad-pill ok">Live</span>}</td>
            <td><div className="ad-tools"><button className="ad-btn sm" onClick={() => toggle(c)}>{c.active ? "Turn off" : "Turn on"}</button><button className="ad-btn sm bad" onClick={() => del(c)}>Delete</button></div></td></tr>; })}</tbody></table></div>}</div>
    <GiftCards api={api} say={say} /></div>;
}
type Gift = { code: string; initial_paise: number; balance_paise: number; recipient_email: string | null; note: string | null; expires_at: string | null; active: boolean };
function GiftCards({ api, say }: { api: Api; say: Say }) {
  const [rows, setRows] = useState<Gift[] | null>(null);
  const [f, setF] = useState({ rupees: "", email: "", note: "", expires: "" });
  const load = () => api("/api/admin/gift-cards").then((r) => r.ok && setRows(r.data.cards));
  useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  async function add(e: React.FormEvent) {
    e.preventDefault();
    const r = await api("/api/admin/gift-cards", { method: "POST", body: JSON.stringify({ rupees: Number(f.rupees), recipientEmail: f.email || null, note: f.note, expiresAt: f.expires ? new Date(f.expires + "T23:59:59+05:30").toISOString() : null }) });
    if (r.ok) { say(`Gift card ${r.data.code} created. Send this code to the buyer.`); setF({ rupees: "", email: "", note: "", expires: "" }); load(); }
    else say("Check the fields. Amount is 100 to 100000 rupees.", true);
  }
  async function toggle(c: Gift) { const r = await api("/api/admin/gift-cards", { method: "PATCH", body: JSON.stringify({ code: c.code, active: !c.active }) }); if (!r.ok) say("Could not update.", true); load(); }
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value });
  return <div style={{ marginTop: 24 }}>
    <form className="ad-panel" onSubmit={add}><h3>New gift card</h3>
      <div className="ad-grid2">
        <div><label className="ad-lab" htmlFor="gc-val">Amount, rupees</label><input id="gc-val" className="ad-in" type="number" min={100} max={100000} value={f.rupees} onChange={set("rupees")} required /></div>
        <div><label className="ad-lab" htmlFor="gc-mail">Recipient email (optional, for your records)</label><input id="gc-mail" className="ad-in" type="email" value={f.email} onChange={set("email")} /></div>
        <div><label className="ad-lab" htmlFor="gc-note">Note (optional)</label><input id="gc-note" className="ad-in" value={f.note} onChange={set("note")} maxLength={200} placeholder="Sold to Asha, Diwali gift" /></div>
        <div><label className="ad-lab" htmlFor="gc-exp">Last day (optional)</label><input id="gc-exp" className="ad-in" type="date" value={f.expires} onChange={set("expires")} /></div>
      </div>
      <div style={{ marginTop: 12 }}><button className="ad-btn pri">Create gift card</button></div></form>
    <div className="ad-panel" style={{ marginTop: 12 }}>{!rows ? <p className="ad-empty">Loading…</p> : rows.length === 0 ? <p className="ad-empty">No gift cards yet. The buyer types the code in the discount code box at checkout.</p>
      : <div className="ad-tablewrap"><table><thead><tr><th>Code</th><th>Left</th><th>Of</th><th>For</th><th>Ends</th><th>Status</th><th /></tr></thead>
        <tbody>{rows.map((c) => { const gone = !!c.expires_at && new Date(c.expires_at) <= new Date();
          return <tr key={c.code}><td><b>{c.code}</b></td><td>{inrPaise(c.balance_paise)}</td><td>{inrPaise(c.initial_paise)}</td><td>{c.recipient_email || c.note || "–"}</td><td>{c.expires_at ? when(c.expires_at) : "–"}</td>
            <td>{!c.active ? <span className="ad-pill">Off</span> : c.balance_paise === 0 ? <span className="ad-pill warn">Spent</span> : gone ? <span className="ad-pill warn">Ended</span> : <span className="ad-pill ok">Live</span>}</td>
            <td><button className="ad-btn sm" onClick={() => toggle(c)}>{c.active ? "Turn off" : "Turn on"}</button></td></tr>; })}</tbody></table></div>}</div></div>;
}
type Rv = { id: number; product_slug: string; order_id: string; name: string; rating: number; body: string; status: "pending" | "approved" | "rejected"; created_at: string };
export function Reviews({ api, say }: { api: Api; say: Say }) {
  const [rows, setRows] = useState<Rv[] | null>(null);
  const load = () => api("/api/admin/reviews").then((r) => r.ok && setRows(r.data.reviews));
  useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  async function set(id: number, status: Rv["status"]) { const r = await api("/api/admin/reviews", { method: "PATCH", body: JSON.stringify({ id, status }) }); if (!r.ok) say("Could not update.", true); load(); }
  async function del(id: number) { if (!window.confirm("Delete this review for good?")) return; const r = await api("/api/admin/reviews", { method: "DELETE", body: JSON.stringify({ id }) }); say(r.ok ? "Deleted." : "Could not delete.", !r.ok); load(); }
  if (!rows) return <p className="ad-empty">Loading…</p>;
  const pending = rows.filter((r) => r.status === "pending").length;
  return <div><div className="ad-tools"><span>{pending} waiting for your OK</span></div>
    {rows.length === 0 ? <p className="ad-empty">No reviews yet. Buyers get a review link in the email sent when their order is marked delivered. Only approved reviews show on the site.</p>
      : rows.map((r) => <div className="ad-panel" key={r.id} style={{ marginTop: 12 }}>
        <div className="ad-row"><b>{"★".repeat(r.rating)}{"☆".repeat(5 - r.rating)} {r.name}</b><small>{r.product_slug} · {r.order_id} · {when(r.created_at)}</small></div>
        <p style={{ whiteSpace: "pre-wrap", margin: "8px 0" }}>{r.body}</p>
        <div className="ad-tools"><span className={`ad-pill ${r.status === "approved" ? "ok" : r.status === "rejected" ? "" : "warn"}`}>{r.status === "approved" ? "Showing" : r.status === "rejected" ? "Hidden" : "Waiting"}</span>
          {r.status !== "approved" && <button className="ad-btn sm pri" onClick={() => set(r.id, "approved")}>Show on site</button>}
          {r.status !== "rejected" && <button className="ad-btn sm" onClick={() => set(r.id, "rejected")}>Hide</button>}
          <button className="ad-btn sm bad" onClick={() => del(r.id)}>Delete</button></div>
      </div>)}</div>;
}
export function Activity({ api }: { api: Api }) {
  const [rows, setRows] = useState<{ id: number; admin_email: string; action: string; target: string; detail: string; created_at: string }[] | null>(null);
  useEffect(() => { api("/api/admin/activity").then((r) => r.ok && setRows(r.data.entries)); }, [api]);
  if (!rows) return <p className="ad-empty">Loading…</p>;
  return <div className="ad-panel">{rows.length === 0 ? <p className="ad-empty">Nothing yet. Status changes, shipments, refunds, notes, stock edits and message handling are recorded here.</p>
    : <div className="ad-tablewrap"><table><thead><tr><th>When</th><th>Who</th><th>What</th><th>Order or item</th><th>Detail</th></tr></thead>
      <tbody>{rows.map((e) => <tr key={e.id}><td>{when(e.created_at)}</td><td>{e.admin_email}</td><td>{e.action}</td><td>{e.target || "–"}</td><td>{e.detail || "–"}</td></tr>)}</tbody></table></div>}</div>;
}
export function Settings({ sb, email, say }: { sb: any; email: string; say: Say }) {
  const [pw, setPw] = useState("");
  async function set(e: React.FormEvent) {
    e.preventDefault();
    if (pw.length < 10) return say("Use at least 10 characters.", true);
    const { error } = await sb.auth.updateUser({ password: pw });
    if (error) say("Could not set the password. Sign in again and retry.", true); else { say("Password saved. You can now sign in with it."); setPw(""); }
  }
  return <div className="ad-grid2"><div className="ad-panel"><h3>Your account</h3><div className="ad-row"><span>Signed in as</span><b>{email}</b></div>
    <form onSubmit={set}><label className="ad-lab" htmlFor="ad-np">Set or change password</label><input id="ad-np" className="ad-in" type="password" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} placeholder="At least 10 characters" />
      <div style={{ marginTop: 12 }}><button className="ad-btn pri">Save password</button></div></form></div>
    <div className="ad-panel"><h3>Who can sign in</h3><p style={{ margin: 0, color: "var(--ad-mute)" }}>Only emails listed in the ADMIN_EMAILS setting in Vercel can open this panel. Owners are the emails in ADMIN_EMAILS and can do everything. Helpers go in STAFF_EMAILS (comma separated) and only see Orders, New order, Inventory, Messages, Returns and Reviews. They cannot refund, change prices, settings, coupons or reports. For either, create the person in Supabase under Authentication, then redeploy.</p></div></div>;
}
