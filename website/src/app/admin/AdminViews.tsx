"use client";
import { Hint, Ic, optionName } from "./Icons";
import { useShop } from "../../site/catalog-context";
import { MfaPanel } from "./Mfa";
import { useEffect, useRef, useState } from "react";
import { csvCell } from "./csv";
import { inrPaise } from "../../lib/money";
import OrderTools, { printSlips } from "./OrderTools";
import { plainError } from "./plain";
import { isClaim } from "../../server/order-flow";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";

export type Order = { name?: string; city?: string; pincode?: string; id: string; status: string; method: "online" | "cod"; email: string; totalPaise: number; subtotalPaise: number; discountPaise?: number; couponCode?: string; shippingPaise: number; codFeePaise: number; trackingRef: string | null; note?: string; codConfirmed?: boolean; createdAt: string; lines: { name: string; option: string; qty: number; unitPaise: number }[] };
export type Api = (path: string, init?: RequestInit) => Promise<{ ok: boolean; status: number; data: any }>;
type Say = (t: string, bad?: boolean) => void;

const STATUSES = ["placed", "paid", "packed", "shipped", "delivered", "cancelled", "refunded"];
const TONE: Record<string, string> = { awaiting_payment: "warn", placed: "info", paid: "info", packed: "warn", shipped: "info", delivered: "ok", cancelled: "bad", refunded: "bad" };
const LABEL = (s: string) => s === "awaiting_payment" ? "Awaiting payment" : s[0].toUpperCase() + s.slice(1);
const TONE_CLS: Record<string, string> = { warn: "border-transparent bg-amber-100 text-amber-900", info: "border-transparent bg-blue-100 text-blue-900", ok: "border-transparent bg-emerald-100 text-emerald-900", bad: "border-transparent bg-red-100 text-red-900" };
export const Pill = ({ s }: { s: string }) => <Badge variant="outline" className={TONE_CLS[TONE[s] ?? ""]}>{LABEL(s)}</Badge>;
export const when = (d: string) => new Date(d).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
const day = (d: Date) => d.toISOString().slice(0, 10);

type Stats = { rev: number; prevRev: number; n: number; prevN: number; cod: number; bars: { label: number; v: number }[] };
export const Sk = () => <div className="ad-skel in" aria-busy="true" aria-label="Loading"><div className="ad-sk" /><div className="ad-sk" /><div className="ad-sk" /></div>;
export function Dashboard({ api, go, tick }: { api: Api; go: (t: any) => void; tick: number }) {
  const [d, setD] = useState<{ stats: Stats; recent: Order[]; truncated: boolean } | null>(null), [err, setErr] = useState(false);
  const [counts, setCounts] = useState<Record<string, number>>({}), [badges, setBadges] = useState<Record<string, number>>({});
  const [setup, setSetup] = useState(0);
  const [low, setLow] = useState<{ name: string; scentName?: string; scent: number; onHand: number }[]>([]);
  useEffect(() => { api("/api/admin/orders?view=dashboard").then((r) => (r.ok ? (setD(r.data), setErr(false)) : setErr(true))); api("/api/admin/orders?view=overview").then((r) => { if (r.ok) { setCounts(r.data.counts); setBadges(r.data.badges ?? {}); } }); }, [api, tick]);
  useEffect(() => { api("/api/admin/inventory").then((r) => r.ok && setLow(r.data.items.filter((i: any) => i.onHand !== null && i.onHand <= (r.data.lowAt || 5)).sort((a: any, b: any) => a.onHand - b.onHand))); }, [api, tick]);
  useEffect(() => { api("/api/admin/setup").then((r) => r.ok && setSetup(new Set(r.data.tables.filter((t: any) => !t.ok).map((t: any) => t.migration)).size + r.data.env.filter((e: any) => e.needed && !e.ok).length)); }, [api]);
  if (err) return <p className="ad-empty">Could not load the dashboard. Press Refresh to try again.</p>;
  if (!d) return <Sk />;
  const s = d.stats, max = Math.max(1, ...s.bars.map((b) => b.v)), aov = s.n ? Math.round(s.rev / s.n) : 0;
  const delta = (a: number, b: number) => b === 0 ? "" : `${a >= b ? "▲" : "▼"} ${Math.abs(Math.round(((a - b) / b) * 100))}% vs previous 30 days`;
  const K = ({ l, v, dd }: { l: string; v: string; dd?: string }) => <Card className="gap-2 py-4"><CardHeader className="pb-0"><CardDescription>{l}</CardDescription><CardTitle className="text-2xl tabular-nums">{v}</CardTitle></CardHeader>{dd && <CardContent className={cn("text-xs", dd.startsWith("▼") ? "text-destructive" : "text-emerald-700")}>{dd}</CardContent>}</Card>;
  const lowN = low.length;
  const tasks: [string, number, string, string][] = [["COD to confirm", counts.cod_confirm ?? 0, "orders", "Cash on delivery orders to confirm with the customer before shipping"], ["to ship", Math.max(0, (counts.ship ?? 0) - (counts.cod_confirm ?? 0)), "orders", "Orders paid and waiting to be packed and shipped"], ["awaiting payment", counts.awaiting_payment ?? 0, "orders", "Customers who started but have not paid"], ["return requests", badges.returns ?? 0, "returns", "Customers asking to send something back"], ["messages", badges.messages ?? 0, "messages", "Unanswered contact messages"], ["reviews to approve", badges.reviews ?? 0, "reviews", "Waiting for your OK before they show"], ["low or sold out", lowN, "inventory", "Items with 5 or fewer in stock"]];
  const open = tasks.filter((t) => t[1] > 0);
  return <>
    <div className="ad-panel ad-todo"><h3>To do today</h3>{open.length === 0 ? <p className="ad-caught">All caught up. Nothing is waiting on you.</p> : <div className="ad-tasks">{open.map(([l, n, t, h]) => <button key={l} className="ad-task" title={h} onClick={() => go(t)}><b>{n}</b><span>{l}</span></button>)}</div>}</div>
    {setup > 0 && <div className="ad-panel ad-alert"><span><b>{setup} setup item{setup > 1 ? "s" : ""} not finished.</b> Some features will not work until they are.</span><button className="ad-btn sm pri" onClick={() => go("setup")}>Open Setup check</button></div>}
    {d.truncated && <div className="ad-panel ad-alert"><span>Totals cover the latest 20,000 orders in the period.</span></div>}
    <div className="grid grid-cols-2 gap-4 lg:grid-cols-4"><K l="Revenue, last 30 days" v={inrPaise(s.rev)} dd={delta(s.rev, s.prevRev)} /><K l="Orders, last 30 days" v={String(s.n)} dd={delta(s.n, s.prevN)} /><K l="Average order" v={inrPaise(aov)} /><K l="Cash on delivery share" v={s.n ? Math.round((s.cod / s.n) * 100) + "%" : "0%"} /></div>
    <div className="ad-grid2">
      <div className="ad-panel"><h3>Revenue, last 14 days</h3><div className="ad-bars">{s.bars.map((b, i) => <div key={i} title={inrPaise(b.v)}><i style={{ height: `${(b.v / max) * 100}%` }} />{b.label}</div>)}</div></div>
      <div className="ad-panel"><h3>Low stock</h3>
        {low.length === 0 ? <p style={{ margin: 0 }} className="ad-empty">Nothing low.</p> : <>{low.slice(0, 6).map((l, i) => <div className="ad-row" key={i}><span>{l.name}{l.scentName && l.scentName !== "Standard" ? `, ${l.scentName}` : ""}</span><span className={"ad-pill " + (l.onHand === 0 ? "bad" : "warn")}>{l.onHand === 0 ? "Sold out" : l.onHand + " left"}</span></div>)}
          {low.length > 6 && <button className="ad-btn sm" style={{ marginTop: 8 }} onClick={() => go("inventory")}>See all {low.length}</button>}</>}
      </div>
    </div>
    <div className="ad-panel"><h3>Latest orders</h3><OrderTable rows={d.recent} onOpen={() => go("orders")} /></div>
  </>;
}

export const itemsText = (o: Order) => { const n = o.lines.reduce((a, l) => a + l.qty, 0); return o.lines.length ? `${o.lines[0].name}${o.lines.length > 1 ? ` +${o.lines.length - 1} more` : ""}${n > 1 ? ` (${n} items)` : ""}` : "–"; };
function OrderTable({ rows, onOpen }: { rows: Order[]; onOpen: (o: Order) => void }) {
  if (!rows.length) return <p className="ad-empty">No orders yet.</p>;
  return <Table><TableHeader><TableRow><TableHead>Order</TableHead><TableHead>Date</TableHead><TableHead>Customer</TableHead><TableHead>Total</TableHead><TableHead>Payment</TableHead><TableHead>Status</TableHead></TableRow></TableHeader>
    <TableBody>{rows.map((o) => <TableRow key={o.id} className="cursor-pointer" onClick={() => onOpen(o)}><TableCell className="font-medium">{o.id}</TableCell><TableCell>{when(o.createdAt)}</TableCell><TableCell>{o.name || o.email}</TableCell><TableCell>{inrPaise(o.totalPaise)}</TableCell><TableCell>{o.method === "cod" ? "COD" : "Online"}</TableCell><TableCell><Pill s={o.status} /></TableCell></TableRow>)}</TableBody></Table>;
}

export function Orders({ counts, tick, api, reload, say, initialQ }: { counts: Record<string, number>; tick: number; api: Api; reload: () => void; say: Say; initialQ: string }) {
  const [f, setF] = useState("all"), [qi, setQi] = useState(initialQ), [q, setQ] = useState(initialQ), [page, setPage] = useState(1);
  const [data, setData] = useState<{ orders: Order[]; total: number; pages: number } | null>(null), [err, setErr] = useState(false), [open, setOpen] = useState<string | null>(null);
  const [sel, setSel] = useState<string[]>([]), [bulk, setBulk] = useState<string | null>(null), [results, setResults] = useState<{ title: string; rows: { id: string; ok: boolean; text: string }[] } | null>(null);
  useEffect(() => { setQi(initialQ); setQ(initialQ); setPage(1); }, [initialQ]);
  useEffect(() => { const t = setTimeout(() => { setQ(qi); setPage(1); }, 300); return () => clearTimeout(t); }, [qi]);
  const seq = useRef(0);
  useEffect(() => {
    const n = ++seq.current;
    api(`/api/admin/orders?page=${page}&status=${f === "all" ? "" : f}&q=${encodeURIComponent(q)}`).then((r) => { if (n !== seq.current) return; if (r.ok) { setData(r.data); setErr(false); } else setErr(true); });
  }, [api, page, f, q, tick]);
  const rows = data?.orders ?? [], cur = rows.find((o) => o.id === open) ?? null;
  const shippable = (o: Order) => !o.trackingRef && ["paid", "placed", "packed"].includes(o.status) && (o.method !== "cod" || !!o.codConfirmed); // COD goes out only after the customer is confirmed
  const picked = rows.filter((o) => sel.includes(o.id) && shippable(o));
  useEffect(() => { setSel([]); }, [page, f, q]);
  // Runs one action per selected order, one at a time, and keeps a result line for each so nothing fails silently.
  async function runBulk(title: string, ids: string[], one: (id: string) => Promise<{ ok: boolean; text: string }>) {
    if (bulk) return;
    const rows: { id: string; ok: boolean; text: string }[] = [];
    for (let i = 0; i < ids.length; i++) {
      setBulk(`${title} ${i + 1} of ${ids.length}…`);
      try { rows.push({ id: ids[i], ...(await one(ids[i])) }); } catch { rows.push({ id: ids[i], ok: false, text: "Could not reach the server. Check this order before repeating." }); }
    }
    setBulk(null); setSel([]); setResults({ title, rows });
    const bad = rows.filter((r) => !r.ok).length;
    say(bad ? `${title}: ${rows.length - bad} done, ${bad} need attention. See the list below.` : `${title}: all ${rows.length} done.`, bad > 0); reload();
  }
  const patchOne = async (id: string, body: object, okText: string) => { const r = await api("/api/admin/orders", { method: "PATCH", body: JSON.stringify({ id, ...body }) }); return { ok: r.ok, text: r.ok ? okText : plainError(r) }; };
  function shipAll() {
    if (!window.confirm(`Create Delhivery shipments for ${picked.length} order${picked.length > 1 ? "s" : ""}? Customers are emailed when each one is picked up.`)) return;
    runBulk("Shipping", picked.map((o) => o.id), (id) => patchOne(id, { action: "ship" }, "Shipment created."));
  }
  function packAll() {
    const ids = picked.filter((o) => o.status !== "packed").map((o) => o.id);
    if (!ids.length) return say("Those are already marked packed.");
    runBulk("Marking packed", ids, (id) => patchOne(id, { status: "packed" }, "Marked packed."));
  }
  async function slipAll() {
    const list: [Order, any][] = []; const rows: { id: string; ok: boolean; text: string }[] = [];
    setBulk("Preparing slips…");
    for (const o of picked) { const r = await api(`/api/admin/orders?address=${o.id}`); if (r.ok && r.data.address) { list.push([o, r.data.address]); rows.push({ id: o.id, ok: true, text: "Slip ready." }); } else rows.push({ id: o.id, ok: false, text: "No address found, so no slip was made." }); }
    setBulk(null);
    if (list.length && !printSlips(list)) { say("Your browser blocked the print window. Allow pop-ups for this site and try again.", true); return; }
    setResults({ title: "Pack slips", rows }); if (rows.some((r) => !r.ok)) say("Some orders had no address. See the list below.", true);
  }
  async function csv() {
    const all: Order[] = [];
    for (let p = 1; p <= 40; p++) { const r = await api(`/api/admin/orders?page=${p}&status=${f === "all" ? "" : f}&q=${encodeURIComponent(q)}`); if (!r.ok) break; all.push(...r.data.orders); if (p >= r.data.pages) break; }
    const lines = [["Order", "Date", "Name", "Email", "City", "Pincode", "Method", "Status", "Items", "Total", "Tracking"], ...all.map((o) => [o.id, o.createdAt, o.name ?? "", o.email, o.city ?? "", o.pincode ?? "", o.method, o.status, o.lines.map((l) => `${l.name} x${l.qty}`).join("; "), String(o.totalPaise / 100), o.trackingRef ?? ""])];
    const blob = new Blob([lines.map((r) => r.map(csvCell).join(",")).join("\n")], { type: "text/csv" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "orders.csv"; a.click();
    say(`Exported ${all.length} order${all.length === 1 ? "" : "s"}.`);
  }
  const chips: [string, string][] = [["all", "All"], ["ship", "To ship"], ["cod_confirm", "COD to confirm"], ["ndr", "Undelivered"], ["rto", "Returning (RTO)"], ["awaiting_payment", "Awaiting payment"], ...STATUSES.map((s): [string, string] => [s, LABEL(s)])];
  const from = data && data.total ? (page - 1) * 50 + 1 : 0, to = data ? Math.min(page * 50, data.total) : 0;
  const allOn = rows.filter(shippable).length > 0 && rows.filter(shippable).every((o) => sel.includes(o.id));
  return <>
    <div className="flex flex-wrap items-center gap-2"><Input className="max-w-sm flex-1" placeholder="Search order, name, email, city, pincode or tracking" aria-label="Search orders" value={qi} onChange={(e) => setQi(e.target.value)} /><Button variant="outline" onClick={csv}>Export CSV</Button></div>
    <div className="ad-chips">{chips.filter(([k]) => k === "all" || k === "ship" || counts[k]).map(([k, l]) => <button key={k} className="ad-chip" aria-pressed={f === k} onClick={() => { setF(k); setPage(1); }}>{l} {counts[k] ?? 0}</button>)}</div>
    {picked.length > 0 && <div className="ad-panel ad-alert"><span><b>{picked.length}</b> selected</span><span className="ad-tools"><Button size="sm" disabled={!!bulk} onClick={shipAll}>{bulk ?? `Ship ${picked.length} with Delhivery`}</Button><Button size="sm" variant="outline" disabled={!!bulk} onClick={packAll}>Mark packed</Button><Button size="sm" variant="outline" disabled={!!bulk} onClick={slipAll}>Print pack slips</Button><Button size="sm" variant="outline" disabled={!!bulk} onClick={() => setSel([])}>Clear</Button></span></div>}
    {results && <div className="ad-panel" role="status"><h3>{results.title}: {results.rows.filter((r) => r.ok).length} done, {results.rows.filter((r) => !r.ok).length} need attention <button className="ad-btn sm" onClick={() => setResults(null)}>Dismiss</button></h3>{results.rows.map((r) => <div className="ad-row" key={r.id}><span>{r.id}</span><span className={"ad-pill " + (r.ok ? "ok" : "bad")}>{r.text}</span></div>)}</div>}
    <div className="ad-panel">
      {err ? <p className="ad-empty">Could not load orders. Press Refresh to try again.</p> : !data ? <Sk /> : rows.length === 0 ? <p className="ad-empty">{q || f !== "all" ? "No orders match. Clear the search or pick All." : "No orders yet."}</p> :
        <Table><TableHeader><TableRow><TableHead className="w-8"><Checkbox aria-label="Select all shippable orders on this page" checked={allOn} onCheckedChange={() => setSel(allOn ? [] : rows.filter(shippable).map((o) => o.id))} /></TableHead><TableHead>Order</TableHead><TableHead>Customer</TableHead><TableHead>Ship to</TableHead><TableHead>Items</TableHead><TableHead>Total</TableHead><TableHead>Payment</TableHead><TableHead>Status</TableHead></TableRow></TableHeader>
          <TableBody>{rows.map((o) => <TableRow key={o.id} className="cursor-pointer" onClick={() => setOpen(o.id)}>
            <TableCell onClick={(e) => e.stopPropagation()}>{shippable(o) && <Checkbox aria-label={`Select ${o.id}`} checked={sel.includes(o.id)} onCheckedChange={() => setSel(sel.includes(o.id) ? sel.filter((x) => x !== o.id) : [...sel, o.id])} />}</TableCell>
            <TableCell><div className="font-medium">{o.id}</div><div className="text-xs text-muted-foreground">{when(o.createdAt)}</div></TableCell><TableCell><div>{o.name || "–"}</div><div className="text-xs text-muted-foreground">{o.email}</div></TableCell>
            <TableCell>{[o.city, o.pincode].filter(Boolean).join(" ") || "–"}</TableCell><TableCell className="max-w-56 truncate">{itemsText(o)}</TableCell><TableCell className="tabular-nums">{inrPaise(o.totalPaise)}</TableCell><TableCell>{o.method === "cod" ? <Badge variant="outline" className={TONE_CLS.warn}>COD</Badge> : "Online"}</TableCell><TableCell><Pill s={o.status} />{o.trackingRef && <div className="mt-1 text-xs text-muted-foreground">{isClaim(o.trackingRef) ? "Booking with Delhivery…" : o.trackingRef}</div>}</TableCell></TableRow>)}</TableBody></Table>}
      {data && data.total > 0 && <div className="ad-pager"><span className="ad-mute">{from}–{to} of {data.total}</span><span className="flex gap-2"><Button size="sm" variant="outline" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</Button><Button size="sm" variant="outline" disabled={page >= data.pages} onClick={() => setPage(page + 1)}>Next</Button></span></div>}
    </div>
    {cur && <Drawer o={cur} api={api} reload={reload} say={say} close={() => setOpen(null)} />}
  </>;
}

function Drawer({ o, api, reload, say, close }: { o: Order; api: Api; reload: () => void; say: Say; close: () => void }) {
  const fnames = useShop().fragrances.map((x) => x.name);
  const [addr, setAddr] = useState<any>(null), [busy, setBusy] = useState(false);
  useEffect(() => { setAddr(null); api(`/api/admin/orders?address=${o.id}`).then((r) => r.ok && setAddr(r.data.address)); }, [o.id, api]);
  useEffect(() => { const k = (e: KeyboardEvent) => e.key === "Escape" && close(); addEventListener("keydown", k); return () => removeEventListener("keydown", k); }, [close]);
  async function patch(body: object, okMsg: string) {
    setBusy(true);
    const r = await api("/api/admin/orders", { method: "PATCH", body: JSON.stringify({ id: o.id, ...body }) });
    setBusy(false);
    if (r.ok) say(r.data?.warning ? `${okMsg} ${r.data.warning}` : okMsg, !!r.data?.warning); else say(plainError(r), true);
    reload();
  }
  const [note, setNote] = useState(o.note ?? "");
  useEffect(() => { setNote(o.note ?? ""); }, [o.id, o.note]);
  const [cb, setCb] = useState(false);
  const needsCod = o.method === "cod" && !o.codConfirmed && !o.trackingRef && ["paid", "placed"].includes(o.status);
  const canShip = !o.trackingRef && ["paid", "placed", "packed"].includes(o.status);
  const canRefund = o.method === "online" && ["paid", "packed", "shipped", "delivered", "cancelled"].includes(o.status);
  const canCancel = !!o.trackingRef && ["packed", "shipped"].includes(o.status);
  return <>
    <Sheet open onOpenChange={(v) => !v && close()}><SheetContent className="adm ad w-full gap-4 overflow-y-auto p-4 sm:max-w-lg" aria-describedby={undefined}>
      <SheetHeader className="p-0"><SheetTitle>{o.id}</SheetTitle><SheetDescription>{when(o.createdAt)} · {o.method === "cod" ? "Cash on delivery" : "Paid online"}</SheetDescription></SheetHeader>
      {o.method === "cod" && !o.trackingRef && ["paid", "placed", "packed"].includes(o.status) && <div className={"ad-panel" + (needsCod ? " ad-alert" : "")}><h3>Cash on delivery</h3>
        {o.codConfirmed ? <div className="ad-row"><span className="ad-pill ok">Confirmed with customer</span><button className="ad-btn sm" disabled={cb} onClick={async () => { setCb(true); await patch({ codConfirmed: false }, "Marked as not confirmed."); setCb(false); }}>Undo</button></div>
          : <><p style={{ margin: "0 0 8px" }}>Call or WhatsApp {addr?.phone ? <b>{addr.phone}</b> : "the customer"} to confirm the address and that they will pay on delivery. Then tick it here so it can ship.</p>
            <div className="ad-tools">{addr?.phone && <a className="ad-btn" href={`tel:${addr.phone}`}>Call</a>}{addr?.phone && <a className="ad-btn" target="_blank" rel="noreferrer" href={`https://wa.me/${String(addr.phone).replace(/\D/g, "").replace(/^(\d{10})$/, "91$1")}`}>WhatsApp</a>}<button className="ad-btn pri" disabled={cb} onClick={async () => { setCb(true); await patch({ codConfirmed: true }, "Confirmed. It can be shipped now."); setCb(false); }}>Customer confirmed</button></div></>}</div>}
      <div className="ad-panel"><h3>Shipping</h3>
        {o.trackingRef ? <div className="ad-row"><span>Tracking (AWB)</span><b>{isClaim(o.trackingRef) ? "Booking in progress. If this stays for more than a few minutes, check Delhivery before retrying." : o.trackingRef}</b></div> : <p style={{ margin: "0 0 8px", color: "var(--ad-mute)" }}>No shipment yet.</p>}
        <div className="ad-tools">{canShip && <button className="ad-btn pri" disabled={busy} onClick={() => (!needsCod || window.confirm("This COD order is not confirmed with the customer yet. Ship anyway?")) && patch({ action: "ship" }, "Shipment created with Delhivery.")}>Ship with Delhivery</button>}
          {canCancel && <button className="ad-btn bad" disabled={busy} onClick={() => window.confirm(`Cancel the Delhivery shipment ${o.trackingRef}?`) && patch({ action: "cancel_shipment" }, "Shipment cancelled.")}>Cancel shipment</button>}
          {canRefund && <button className="ad-btn bad" disabled={busy} onClick={() => window.confirm(`Refund ${inrPaise(o.totalPaise)} to the customer for ${o.id}? This cannot be undone.`) && patch({ action: "refund" }, "Refund sent. The customer has been emailed.")}>Refund {inrPaise(o.totalPaise)}</button>}
          <a className="ad-btn" href={`/track?id=${o.id}`} target="_blank" rel="noreferrer">Customer tracking page ↗</a>
          <a className="ad-btn" href={`/invoice/${o.id}?email=${encodeURIComponent(o.email)}`} target="_blank" rel="noreferrer">Invoice ↗</a></div></div>
      <div className="ad-panel"><h3>Customer</h3><div>{o.email}</div>
        {addr ? <p style={{ margin: "8px 0 0" }}>{addr.name} · {addr.phone}<br />{[addr.line1, addr.line2, addr.city, addr.state, addr.pincode].filter(Boolean).join(", ")}</p> : <p className="ad-empty" style={{ padding: 8 }}>Loading address…</p>}</div>
      <div className="ad-panel"><h3>Items</h3>{o.lines.map((l, i) => <div className="ad-row" key={i}><span>{l.name}{optionName(l.option, fnames) ? `, ${optionName(l.option, fnames)}` : ""} × {l.qty}</span><span>{inrPaise(l.unitPaise * l.qty)}</span></div>)}<hr style={{ border: 0, borderTop: "1px solid var(--ad-line)" }} />
        <div className="ad-row"><span>Subtotal</span><span>{inrPaise(o.subtotalPaise)}</span></div>{!!o.discountPaise && <div className="ad-row"><span>Discount{o.couponCode ? ` (${o.couponCode})` : ""}</span><span>-{inrPaise(o.discountPaise)}</span></div>}<div className="ad-row"><span>Shipping</span><span>{o.shippingPaise ? inrPaise(o.shippingPaise) : "Free"}</span></div>
        {o.codFeePaise > 0 && <div className="ad-row"><span>COD fee</span><span>{inrPaise(o.codFeePaise)}</span></div>}<div className="ad-row"><b>Total</b><b>{inrPaise(o.totalPaise)}</b></div></div>
      <details className="ad-more"><summary>More: status, refund, note</summary><div className="ad-morebody">
      <div><label className="ad-lab" htmlFor="ad-st" style={{ marginTop: 0 }}>Status</label>
        <select id="ad-st" title="Setting Shipped emails the customer. Cancelling puts the stock back." className="ad-in" value={o.status} disabled={busy} onChange={(e) => patch({ status: e.target.value }, "Status updated.")}>{[...new Set([o.status, ...STATUSES])].map((s) => <option key={s} value={s}>{LABEL(s)}</option>)}</select>
        </div>
      <OrderTools o={o} addr={addr} api={api} say={say} reload={reload} />
      <div className="ad-panel"><h3>Internal note <small className="ad-mute">(never shown to the customer)</small></h3>
        <textarea className="ad-in" rows={3} maxLength={2000} aria-label="Internal note" value={note} onChange={(e) => setNote(e.target.value)} />
        <div style={{ marginTop: 8 }}><button className="ad-btn sm" disabled={busy || note === (o.note ?? "")} onClick={() => patch({ note }, "Note saved.")}>Save note</button></div></div>
      </div></details>
    </SheetContent></Sheet>
  </>;
}

type Item = { key: string; sku?: string; name: string; type: string; scent: number; scentName?: string; pricePaise: number; onHand: number | null; waiting: number };
export function Inventory({ api, say }: { api: Api; say: Say }) {
  const [items, setItems] = useState<Item[] | null>(null), [q, setQ] = useState(""), [only, setOnly] = useState<"all" | "attention" | "low">("all"), [col, setCol] = useState("all");
  const [failed, setFailed] = useState(false), [lowAt, setLowAt] = useState(5), [saving, setSaving] = useState<string | null>(null);
  const load = () => api("/api/admin/inventory").then((r) => (r.ok ? (setItems(r.data.items), setLowAt(r.data.lowAt || 5), setFailed(false)) : setFailed(true)));
  useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const [reason, setReason] = useState("Correction"), [hist, setHist] = useState<{ key: string; rows: { who: string; detail: string; at: string }[] } | null>(null);
  async function showHist(key: string) { if (hist?.key === key) return setHist(null); const r = await api(`/api/admin/inventory?history=${key}`, { cache: "no-store" }); setHist({ key, rows: r.ok ? r.data.history : [] }); }
  async function save(key: string, onHand: number | null, was: number | null) {
    if (saving) return;
    setSaving(key);
    const r = await api("/api/admin/inventory", { method: "PATCH", body: JSON.stringify({ key, onHand, reason, expectedOnHand: was }) });
    setHist(null);
    say(r.ok ? "Stock saved." : plainError(r, "Could not save stock."), !r.ok); await load(); setSaving(null);
  }
  if (!items) return failed ? <p className="ad-empty" role="alert">Could not load this. Refresh to try again.</p> : <Sk />;
  const low = (i: Item) => i.onHand !== null && i.onHand <= lowAt;
  const types = [...new Set(items.map((i) => i.type))];
  const list = items.filter((i) => (col === "all" || i.type === col) && (!q.trim() || `${i.name} ${i.scentName ?? ""} ${i.type} ${i.sku ?? ""}`.toLowerCase().includes(q.trim().toLowerCase())) && (only === "all" || (only === "low" ? low(i) : low(i) || i.waiting > 0)));
  const tracked = items.filter((i) => i.onHand !== null);
  return <div>
    <div className="ad-kpis">
      <div className="ad-kpi"><small>With a stock count</small><b>{tracked.length}</b><small>of {items.length}</small></div>
      <div className="ad-kpi"><small>Low stock ({lowAt} or fewer)</small><b>{tracked.filter((i) => i.onHand! > 0 && i.onHand! <= lowAt).length}</b></div>
      <div className="ad-kpi"><small>Sold out</small><b>{tracked.filter((i) => i.onHand === 0).length}</b></div>
      <div className="ad-kpi"><small>Customers waiting</small><b>{items.reduce((n, i) => n + i.waiting, 0)}</b></div>
    </div>
    <div className="ad-tools" style={{ margin: "12px 0" }}>
      <input className="ad-in" placeholder="Search product, fragrance or SKU" aria-label="Search stock" value={q} onChange={(e) => setQ(e.target.value)} />
      <button className={"ad-btn sm" + (only === "all" ? " pri" : "")} aria-pressed={only === "all"} onClick={() => setOnly("all")}>All</button>
      <button className={"ad-btn sm" + (only === "attention" ? " pri" : "")} aria-pressed={only === "attention"} onClick={() => setOnly("attention")}>Needs attention</button>
      <button className={"ad-btn sm" + (only === "low" ? " pri" : "")} aria-pressed={only === "low"} onClick={() => setOnly("low")}>Low stock</button>
      <span className="ad-mute">Reason for change</span><select className="ad-in" aria-label="Reason for the next stock change" title="Recorded in the history of each change" value={reason} onChange={(e) => setReason(e.target.value)} style={{ width: "auto" }}>{["Correction", "Stock received", "Damaged or lost", "Gift or sample", "Stock count"].map((r) => <option key={r}>{r}</option>)}</select>
      <select className="ad-in" aria-label="Collection" value={col} onChange={(e) => setCol(e.target.value)} style={{ width: "auto" }}><option value="all">All collections</option>{types.map((t) => <option key={t} value={t}>{t}</option>)}</select>
    </div>
    <div className="ad-panel"><Hint>Type how many you have and click away to save, or use − and +. An empty box means no count has been set yet. When a sold-out item is restocked, everyone waiting gets an email.</Hint>
      {list.length === 0 ? <p className="ad-empty">Nothing matches.</p> : <div className="ad-tablewrap"><table><thead><tr><th>Product</th><th>SKU</th><th>Option</th><th className="num">Price</th><th>In stock</th><th className="num">Waiting</th><th /></tr></thead>
        <tbody>{list.map((i) => <tr key={i.key}><td>{i.name}<br /><small style={{ color: "var(--ad-mute)" }}>{i.type}</small></td><td><code>{i.sku}</code></td><td>{i.scentName ?? (i.scent ? `Scent ${i.scent}` : "Standard")}</td><td className="num">{inrPaise(i.pricePaise)}</td>
          <td><span className="ad-stk"><button className="ad-btn sm" aria-label={`One less ${i.name}`} disabled={!i.onHand || !!saving} onClick={() => save(i.key, (i.onHand ?? 0) - 1, i.onHand)}>−</button><input className="ad-in" style={{ width: 70 }} type="number" min={0} placeholder="Set" disabled={!!saving} defaultValue={i.onHand ?? ""} key={i.onHand ?? "unset"} aria-label={`Stock for ${i.name}`} onBlur={(e) => { if (e.target.value === "") return; const n = Number(e.target.value); if (Number.isInteger(n) && n >= 0 && n !== i.onHand) save(i.key, n, i.onHand); }} /><button className="ad-btn sm" aria-label={`One more ${i.name}`} disabled={!!saving} onClick={() => save(i.key, (i.onHand ?? 0) + 1, i.onHand)}>+</button></span>
            {i.onHand === 0 && <> <span className="ad-pill bad">Sold out</span></>}{i.onHand !== null && i.onHand > 0 && i.onHand <= lowAt && <> <span className="ad-pill warn">Low</span></>}</td>
          <td className="num">{i.waiting || "–"}</td><td><button className="ad-btn sm ic" title="Stock history" aria-label={`Stock history for ${i.name}`} onClick={() => showHist(i.key)}><Ic n="activity" /></button></td></tr>)}</tbody></table></div>}</div>
    {hist && <div className="ad-panel" ref={(el) => el?.scrollIntoView({ block: "nearest", behavior: "smooth" })}><h3>Stock history, {items.find((x) => x.key === hist.key)?.name} {items.find((x) => x.key === hist.key)?.scentName ?? ""}</h3>{hist.rows.length === 0 ? <p className="ad-empty">No manual changes recorded yet. Sales take stock automatically and are not listed here.</p> : hist.rows.map((h, k) => <div className="ad-row" key={k}><span>{h.detail}</span><span className="ad-mute">{h.who} · {when(h.at)}</span></div>)}</div>}</div>;
}

export function Messages({ api, say }: { api: Api; say: Say }) {
  const [rows, setRows] = useState<{ id: number; name: string; email: string; message: string; handled: boolean; createdAt: string }[] | null>(null);
  const [showDone, setShowDone] = useState(false);
  const [failed, setFailed] = useState(false);
  const load = () => api("/api/admin/messages").then((r) => (r.ok ? (setRows(r.data.messages), setFailed(false)) : setFailed(true)));
  useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  async function mark(id: number, handled: boolean) { const r = await api("/api/admin/messages", { method: "PATCH", body: JSON.stringify({ id, handled }) }); if (!r.ok) say(plainError(r, "Could not update."), true); load(); }
  async function del(id: number) { if (!window.confirm("Delete this message for good?")) return; const r = await api("/api/admin/messages", { method: "DELETE", body: JSON.stringify({ id }) }); say(r.ok ? "Deleted." : "Could not delete.", !r.ok); load(); }
  if (!rows) return failed ? <p className="ad-empty" role="alert">Could not load this. Refresh to try again.</p> : <Sk />;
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
type Coupon = { code: string; kind: "percent" | "flat" | "shipping"; value: number; min_subtotal_rupees: number; max_uses: number | null; used: number; expires_at: string | null; active: boolean; starts_at?: string | null; first_order_only?: boolean | null; once_per_customer?: boolean | null; max_discount_rupees?: number | null; product_ids?: string[] | null; collections?: string[] | null };
const CP0 = { code: "", kind: "percent", value: "", min: "", max: "", starts: "", expires: "", cap: "", first: false, once: false, products: [] as string[], collections: [] as string[] };
const couponRule = (c: Coupon) => [c.first_order_only && "first order only", c.once_per_customer && "one use per customer", c.product_ids?.length && `${c.product_ids.length} product${c.product_ids.length > 1 ? "s" : ""}`, c.collections?.length && c.collections.join(", ")].filter(Boolean).join(" · ");
export function Coupons({ api, say }: { api: Api; say: Say }) {
  const [rows, setRows] = useState<Coupon[] | null>(null), [prods, setProds] = useState<{ id: string; name: string }[]>([]);
  const colls = useShop().collections.map((c) => c.name);
  const [f, setF] = useState(CP0);
  const load = () => api("/api/admin/coupons").then((r) => r.ok && setRows(r.data.coupons));
  useEffect(() => { load(); api("/api/admin/products").then((r) => r.ok && setProds((r.data.items ?? []).map((x: { id: string; name: string }) => ({ id: x.id, name: x.name })))); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  async function add(e: React.FormEvent) {
    e.preventDefault();
    const day = (v: string, end: boolean) => v ? new Date(v + (end ? "T23:59:59+05:30" : "T00:00:00+05:30")).toISOString() : null;
    const body = { code: f.code, kind: f.kind, value: f.kind === "shipping" ? 0 : Number(f.value), minSubtotalRupees: f.min ? Number(f.min) : 0, maxUses: f.max ? Number(f.max) : null, expiresAt: day(f.expires, true), startsAt: day(f.starts, false),
      firstOrderOnly: f.first, oncePerCustomer: f.once, maxDiscountRupees: f.kind === "percent" && f.cap ? Number(f.cap) : null, productIds: f.products, collections: f.collections };
    const r = await api("/api/admin/coupons", { method: "POST", body: JSON.stringify(body) });
    if (r.ok) { say("Code created."); setF(CP0); load(); }
    else say(r.data?.error === "exists" ? "That code already exists." : r.data?.error === "migration_needed" ? "These options need the 0021 update run in Supabase first." : r.data?.detail === "starts_after_ends" ? "The start day must be before the last day." : "Check the fields. Codes are 3 to 24 letters or numbers, percent is 1 to 100.", true);
  }
  async function toggle(c: Coupon) { const r = await api("/api/admin/coupons", { method: "PATCH", body: JSON.stringify({ code: c.code, active: !c.active }) }); if (!r.ok) say("Could not update.", true); load(); }
  async function del(c: Coupon) { if (!window.confirm(`Delete ${c.code}? Past orders keep their discount.`)) return; const r = await api("/api/admin/coupons", { method: "DELETE", body: JSON.stringify({ code: c.code }) }); say(r.ok ? "Deleted." : "Could not delete.", !r.ok); load(); }
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value });
  const pick = (k: "products" | "collections", v: string) => setF({ ...f, [k]: f[k].includes(v) ? f[k].filter((x) => x !== v) : [...f[k], v] });
  return <div>
    <details className="ad-panel ad-more"><summary>+ New discount code</summary><form onSubmit={add} className="ad-morebody">
      <div className="ad-grid2">
        <div><label className="ad-lab" htmlFor="cp-code">Code</label><input id="cp-code" className="ad-in" value={f.code} onChange={set("code")} placeholder="WELCOME10" maxLength={24} required /></div>
        <div><label className="ad-lab" htmlFor="cp-kind">Type</label><select id="cp-kind" className="ad-in" value={f.kind} onChange={set("kind")}><option value="percent">Percent off</option><option value="flat">Rupees off</option><option value="shipping">Free delivery</option></select></div>
        {f.kind !== "shipping" && <div><label className="ad-lab" htmlFor="cp-val">{f.kind === "percent" ? "Percent" : "Rupees"}</label><input id="cp-val" className="ad-in" type="number" min={1} max={f.kind === "percent" ? 100 : 100000} value={f.value} onChange={set("value")} required /></div>}
        {f.kind === "percent" && <div><label className="ad-lab" htmlFor="cp-cap">Most it can take off, ₹ (optional)</label><input id="cp-cap" className="ad-in" type="number" min={1} value={f.cap} onChange={set("cap")} /></div>}
        <div><label className="ad-lab" htmlFor="cp-min">Minimum order, ₹ (optional)</label><input id="cp-min" className="ad-in" type="number" min={0} value={f.min} onChange={set("min")} /></div>
        <div><label className="ad-lab" htmlFor="cp-max">Total uses allowed (optional)</label><input id="cp-max" className="ad-in" type="number" min={1} value={f.max} onChange={set("max")} /></div>
        <div><label className="ad-lab" htmlFor="cp-start">First day (optional)</label><input id="cp-start" className="ad-in" type="date" value={f.starts} onChange={set("starts")} /></div>
        <div><label className="ad-lab" htmlFor="cp-exp">Last day (optional)</label><input id="cp-exp" className="ad-in" type="date" value={f.expires} onChange={set("expires")} /></div>
      </div>
      <fieldset style={{ border: 0, padding: 0, margin: "12px 0 0" }}><legend className="ad-lab">Who can use it</legend>
        <label style={{ display: "block" }}><input type="checkbox" checked={f.first} onChange={(e) => setF({ ...f, first: e.target.checked })} /> First order only (people who have never ordered with that email)</label>
        <label style={{ display: "block" }}><input type="checkbox" checked={f.once} onChange={(e) => setF({ ...f, once: e.target.checked })} /> One use per customer (by email)</label></fieldset>
      <fieldset style={{ border: 0, padding: 0, margin: "12px 0 0" }}><legend className="ad-lab">Only for these pieces (leave empty for everything)</legend>
        <div className="ad-tools">{colls.map((c) => <label key={c}><input type="checkbox" checked={f.collections.includes(c)} onChange={() => pick("collections", c)} /> All {c}</label>)}</div>
        {prods.length > 0 && <div className="ad-tools" style={{ marginTop: 4 }}>{prods.map((x) => <label key={x.id}><input type="checkbox" checked={f.products.includes(x.id)} onChange={() => pick("products", x.id)} /> {x.name}</label>)}</div>}
        {(f.products.length > 0 || f.collections.length > 0) && <p className="ad-mute" style={{ margin: "4px 0 0" }}>The discount is worked out only on these pieces. The minimum order still counts the whole bag.</p>}</fieldset>
      <div style={{ marginTop: 12 }}><button className="ad-btn pri">Create code</button></div></form></details>
    <div className="ad-panel" style={{ marginTop: 12 }}>{!rows ? <Sk /> : rows.length === 0 ? <p className="ad-empty">No codes yet.</p>
      : <div className="ad-tablewrap"><table><thead><tr><th>Code</th><th>Takes off</th><th>Minimum</th><th>Used</th><th>Runs</th><th>Status</th><th /></tr></thead>
        <tbody>{rows.map((c) => { const over = c.max_uses !== null && c.used >= c.max_uses, gone = !!c.expires_at && new Date(c.expires_at) <= new Date(), soon = !!c.starts_at && new Date(c.starts_at) > new Date(), rule = couponRule(c);
          return <tr key={c.code}><td><b>{c.code}</b>{rule && <div className="ad-mute" style={{ fontSize: 12 }}>{rule}</div>}</td><td>{c.kind === "percent" ? `${c.value}%${c.max_discount_rupees ? ` (up to ${inrPaise(c.max_discount_rupees * 100)})` : ""}` : c.kind === "shipping" ? "Free delivery" : inrPaise(c.value * 100)}</td><td>{c.min_subtotal_rupees ? inrPaise(c.min_subtotal_rupees * 100) : "–"}</td>
            <td>{c.used}{c.max_uses !== null ? ` of ${c.max_uses}` : ""}</td><td>{c.starts_at || c.expires_at ? `${c.starts_at ? when(c.starts_at) : "now"} to ${c.expires_at ? when(c.expires_at) : "no end"}` : "–"}</td>
            <td>{!c.active ? <span className="ad-pill">Off</span> : over ? <span className="ad-pill warn">Used up</span> : gone ? <span className="ad-pill warn">Ended</span> : soon ? <span className="ad-pill info">Starts soon</span> : <span className="ad-pill ok">Live</span>}</td>
            <td><div className="ad-tools"><button className="ad-btn sm" onClick={() => toggle(c)}>{c.active ? "Turn off" : "Turn on"}</button><button className="ad-btn sm ic bad" title="Delete code" aria-label={`Delete ${c.code}`} onClick={() => del(c)}><Ic n="trash" /></button></div></td></tr>; })}</tbody></table></div>}</div>
    <GiftCards api={api} say={say} /></div>;
}
type Gift = { code: string; initial_paise: number; balance_paise: number; recipient_email: string | null; note: string | null; expires_at: string | null; active: boolean };
function GiftCards({ api, say }: { api: Api; say: Say }) {
  const [rows, setRows] = useState<Gift[] | null>(null);
  const [f, setF] = useState({ rupees: "", email: "", note: "", expires: "" });
  const [pending, setPending] = useState(false), [reqId, setReqId] = useState(() => crypto.randomUUID()), [loadErr, setLoadErr] = useState("");
  const load = () => api("/api/admin/gift-cards").then((r) => { if (r.ok) { setRows(r.data.cards); setLoadErr(""); } else setLoadErr(plainError(r, "Could not load gift cards.")); });
  useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  async function add(e: React.FormEvent) {
    e.preventDefault();
    if (pending) return;
    setPending(true); // the same requestId is re-sent on a retry, so a double click or a slow network cannot make two cards
    const r = await api("/api/admin/gift-cards", { method: "POST", body: JSON.stringify({ requestId: reqId, rupees: Number(f.rupees), recipientEmail: f.email || null, note: f.note, expiresAt: f.expires ? new Date(f.expires + "T23:59:59+05:30").toISOString() : null }) });
    setPending(false);
    if (r.ok) { say(`Gift card ${r.data.code} created. Send this code to the buyer.`); setF({ rupees: "", email: "", note: "", expires: "" }); setReqId(crypto.randomUUID()); load(); }
    else say(r.data?.message ?? (r.status === 400 ? "Check the fields. Amount is 100 to 100000 rupees." : plainError(r)), true);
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
      <div style={{ marginTop: 12 }}><button className="ad-btn pri" disabled={pending}>{pending ? "Creating…" : "Create gift card"}</button></div></form>
    <div className="ad-panel" style={{ marginTop: 12 }}>{loadErr ? <p className="ad-empty" role="alert">{loadErr}</p> : !rows ? <Sk /> : rows.length === 0 ? <p className="ad-empty">No gift cards yet. The buyer types the code in the discount code box at checkout.</p>
      : <div className="ad-tablewrap"><table><thead><tr><th>Code</th><th className="num">Left</th><th className="num">Of</th><th>For</th><th>Ends</th><th>Status</th><th /></tr></thead>
        <tbody>{rows.map((c) => { const gone = !!c.expires_at && new Date(c.expires_at) <= new Date();
          return <tr key={c.code}><td><b>{c.code}</b></td><td className="num">{inrPaise(c.balance_paise)}</td><td className="num">{inrPaise(c.initial_paise)}</td><td>{c.recipient_email || c.note || "–"}</td><td>{c.expires_at ? when(c.expires_at) : "–"}</td>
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
  if (!rows) return <Sk />;
  const pending = rows.filter((r) => r.status === "pending").length;
  return <div><div className="ad-tools"><span>{pending} waiting for your OK</span></div>
    {rows.length === 0 ? <p className="ad-empty">No reviews yet. Buyers get a review link in the email sent when their order is marked delivered. Only approved reviews show on the site.</p>
      : rows.map((r) => <div className="ad-panel" key={r.id} style={{ marginTop: 12 }}>
        <div className="ad-row"><b><span role="img" aria-label={`${r.rating} out of 5 stars`}>{"★".repeat(r.rating)}{"☆".repeat(5 - r.rating)}</span> {r.name}</b><small>{r.product_slug} · {r.order_id} · {when(r.created_at)}</small></div>
        <p style={{ whiteSpace: "pre-wrap", margin: "8px 0" }}>{r.body}</p>
        <div className="ad-tools"><span className={`ad-pill ${r.status === "approved" ? "ok" : r.status === "rejected" ? "" : "warn"}`}>{r.status === "approved" ? "Showing" : r.status === "rejected" ? "Hidden" : "Waiting"}</span>
          {r.status !== "approved" && <button className="ad-btn sm pri" onClick={() => set(r.id, "approved")}>Show on site</button>}
          {r.status !== "rejected" && <button className="ad-btn sm" onClick={() => set(r.id, "rejected")}>Hide</button>}
          <button className="ad-btn sm bad" onClick={() => del(r.id)}>Delete</button></div>
      </div>)}</div>;
}
export function Activity({ api }: { api: Api }) {
  const [rows, setRows] = useState<{ id: number; admin_email: string; action: string; target: string; detail: string; created_at: string }[] | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => { api("/api/admin/activity").then((r) => (r.ok ? setRows(r.data.entries) : setFailed(true))); }, [api]);
  if (!rows) return failed ? <p className="ad-empty" role="alert">Could not load this. Refresh to try again.</p> : <Sk />;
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
    <div className="ad-panel"><h3>Who can sign in</h3><Hint>Only people on the Team page can open this panel. Owners can do everything; staff only see Orders, New order, Inventory, Messages, Returns and Reviews. The emails in ADMIN_EMAILS in Vercel are always owners, as a safety net. A shopper's account never gets access unless the owner adds it there.</Hint></div><MfaPanel sb={sb} say={say} /></div>;
}
