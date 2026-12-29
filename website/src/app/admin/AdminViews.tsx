"use client";
import { Hint, Ic, optionName } from "./Icons";
import { useShop } from "../../site/catalog-context";
import { useEffect, useRef, useState } from "react";
import { csvCell } from "./csv";
import { inrPaise } from "../../lib/money";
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
import { CircleAlert, CircleCheck, Circle, ShoppingBag, X } from "lucide-react";
import { DataTable, EmptyState, SkeletonBar, SkeletonRows, StatCard, StatusPill, type Tone } from "./ui";
import type { Go, Tab } from "./nav";

export type Order = { name?: string; city?: string; pincode?: string; id: string; status: string; method: "online" | "cod"; email: string; totalPaise: number; subtotalPaise: number; discountPaise?: number; couponCode?: string; shippingPaise: number; codFeePaise: number; trackingRef: string | null; courier?: string | null; note?: string; codConfirmed?: boolean; addressRequested?: boolean; createdAt: string; lines: { name: string; option: string; qty: number; unitPaise: number }[] };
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

const ORDER_TONE: Record<string, Tone> = { awaiting_payment: "warn", placed: "info", paid: "info", packed: "warn", shipped: "info", delivered: "ok", cancelled: "bad", refunded: "bad" };
const plural = (n: number, one: string, many = one + "s") => `${n} ${n === 1 ? one : many}`;
const one = (n: number, w: string) => (n === 1 ? w.replace("returns", "return").replace("messages", "message").replace("reviews", "review").replace("deliveries", "delivery") : w);
const ls = { get: (k: string) => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* storage blocked */ } } };

/** "Today": what needs the owner, then a small sales summary, recent orders and (in the first weeks) a setup checklist. Counts come from the shell's overview read; a few cheap extra reads fill in stock, waiting list and setup. */
export function Dashboard({ api, go, tick, counts, badges, allowed }: { api: Api; go: Go; tick: number; counts: Record<string, number>; badges: Record<string, number>; allowed: (t: string) => boolean }) {
  const [d, setD] = useState<{ stats: Stats; recent: Order[]; truncated: boolean } | null>(null), [err, setErr] = useState(false);
  const [low, setLow] = useState<{ name: string; scentName?: string; onHand: number }[] | null>(null), [wait, setWait] = useState<number | null>(null);
  const [cl, setCl] = useState<{ products: number | null; team: number | null; setupBad: number | null } | null>(null);
  const [hidden, setHidden] = useState(() => ls.get("ad-setup-hide") === "1"), [shipSeen, setShipSeen] = useState(() => ls.get("ad-setup-ship") === "1");
  useEffect(() => { api("/api/admin/orders?view=dashboard").then((r) => (r.ok ? (setD(r.data), setErr(false)) : setErr(true))); }, [api, tick]);
  useEffect(() => {
    if (!allowed("inventory")) { setLow([]); return; }
    api("/api/admin/inventory").then((r) => setLow(r.ok ? r.data.items.filter((i: any) => i.onHand !== null && i.onHand <= (r.data.lowAt || 5)).sort((a: any, b: any) => a.onHand - b.onHand) : []));
  }, [api, tick, allowed]);
  useEffect(() => {
    if (!allowed("waitlist")) { setWait(0); return; }
    api("/api/admin/waitlist").then((r) => setWait(r.ok ? (r.data.groups as { onHand: number | null; people: unknown[]; hidden: boolean }[]).filter((g) => !g.hidden && (g.onHand === null || g.onHand > 0)).reduce((n, g) => n + g.people.length, 0) : 0));
  }, [api, tick, allowed]);
  useEffect(() => {
    if (hidden) return;
    Promise.all([allowed("products") ? api("/api/admin/products") : null, allowed("team") ? api("/api/admin/team") : null, allowed("setup") ? api("/api/admin/setup") : null]).then(([p, t, s]) => setCl({
      products: p?.ok ? p.data.items.length : null, team: t?.ok ? t.data.members.length : null,
      setupBad: s?.ok ? new Set(s.data.tables.filter((x: any) => !x.ok).map((x: any) => x.migration)).size + s.data.env.filter((e: any) => e.needed && !e.ok).length : null }));
  }, [api, hidden, allowed]);

  const lowN = badges.inventory ?? low?.length ?? 0;
  const lowNames = (low ?? []).slice(0, 3).map((l) => l.name + (l.scentName && l.scentName !== "Standard" ? `, ${l.scentName}` : "")).join("; ");
  type Todo = { key: string; n: number; what: string; hint: string; btn: string; tab: Tab; filter?: string };
  const packTab: Tab = allowed("pack") ? "pack" : "orders";
  const all: Todo[] = [
    { key: "pack", n: Math.max(0, (counts.ship ?? 0) - (counts.cod_confirm ?? 0)), what: "to pack", hint: "Paid, and waiting to be packed.", btn: "Open pack list", tab: packTab, filter: packTab === "orders" ? "ship" : undefined },
    { key: "ship", n: counts.packed ?? 0, what: "to ship", hint: "Packed, and waiting for a courier booking.", btn: "Ship them", tab: "orders", filter: "packed" },
    { key: "cod", n: counts.cod_confirm ?? 0, what: "cash on delivery to confirm", hint: "Call or WhatsApp the customer before sending.", btn: "Confirm", tab: "orders", filter: "cod_confirm" },
    { key: "ret", n: badges.returns ?? 0, what: "returns to answer", hint: "Customers asking to send something back.", btn: "Answer", tab: "returns" },
    { key: "msg", n: badges.messages ?? 0, what: "messages unanswered", hint: "From the contact form.", btn: "Reply", tab: "messages" },
    { key: "fail", n: (counts.ndr ?? 0) + (counts.rto ?? 0), what: "failed deliveries", hint: "Did not reach the customer; decide what to do next.", btn: "Review", tab: "codrisk" },
    { key: "low", n: lowN, what: "low or sold out", hint: lowNames || "Five or fewer left.", btn: "See stock", tab: "inventory" },
    { key: "rev", n: badges.reviews ?? 0, what: "reviews to approve", hint: "They show on the site once you say yes.", btn: "Approve", tab: "reviews" },
    { key: "wait", n: wait ?? 0, what: "waiting for pieces now in stock", hint: "Tell them it is back.", btn: "Notify", tab: "waitlist" },
    { key: "pay", n: counts.awaiting_payment ?? 0, what: "awaiting payment", hint: "Started checkout but have not paid yet.", btn: "Follow up", tab: "orders", filter: "awaiting_payment" },
  ];
  const todos = all.filter((t) => t.n > 0 && allowed(t.tab));
  const pending = low === null || wait === null;

  const steps: { key: string; label: string; done: boolean; tab: Tab; mark?: () => void }[] = [];
  if (cl) {
    if (cl.products !== null) steps.push({ key: "prod", label: "Add your products", done: cl.products > 0, tab: "products" });
    if (allowed("shipping")) steps.push({ key: "ship", label: "Check shipping and cash on delivery", done: shipSeen, tab: "shipping", mark: () => { ls.set("ad-setup-ship", "1"); setShipSeen(true); } });
    if (allowed("manual")) steps.push({ key: "test", label: "Place a test order", done: (counts.all ?? 0) > 0, tab: "manual" });
    if (cl.team !== null) steps.push({ key: "team", label: "Add someone from your team", done: cl.team > 0, tab: "team" });
    if (cl.setupBad !== null) steps.push({ key: "setup", label: "Connect payments, email and courier", done: cl.setupBad === 0, tab: "setup" });
  }
  const doneN = steps.filter((x) => x.done).length;

  if (err) return <EmptyState icon={CircleAlert} title="Could not load the sales numbers" hint="Press Refresh to try again." />;
  const s = d?.stats, delta = (a: number, b: number) => (b === 0 ? undefined : `${Math.abs(Math.round(((a - b) / b) * 100))}% ${a >= b ? "up on" : "down on"} the 30 days before`);
  const max = s ? Math.max(1, ...s.bars.map((b) => b.v)) : 1, sumLast = (n: number) => (s ? s.bars.slice(-n).reduce((a, b) => a + b.v, 0) : 0);
  return <div className="adx-today">
    <section className="adx-block adx-needs" aria-labelledby="adx-needs-h">
      <h2 id="adx-needs-h">Needs you</h2>
      {todos.length === 0 && !pending ? <EmptyState icon={CircleCheck} title="Nothing needs you right now" hint="New orders, messages and returns will appear here as they come in." />
        : <ul className="adx-todos">{todos.map((t) => <li key={t.key}><span className="adx-todo-n" aria-hidden="true">{t.n}</span><div className="adx-todo-t"><b>{t.n} {one(t.n, t.what)}</b><span>{t.hint}</span></div><Button variant="outline" onClick={() => go(t.tab, t.filter ? { filter: t.filter } : undefined)} aria-label={`${t.btn}: ${t.n} ${one(t.n, t.what)}`}>{t.btn}</Button></li>)}
          {pending && <li className="adx-todo-sk" aria-busy="true"><SkeletonBar w={40} h={40} /><SkeletonBar w="55%" h={14} /></li>}</ul>}
    </section>
    <aside className="adx-side-col">
      {!hidden && (cl === null ? <div className="adx-block" aria-busy="true"><SkeletonBar w="50%" h={16} /><div className="adx-skgap" /><SkeletonRows rows={4} cols={1} /></div> : steps.length > 0 && <section className="adx-block adx-check" aria-labelledby="adx-check-h">
        <div className="adx-check-head"><h2 id="adx-check-h">Get set up</h2><button type="button" className="adx-x" aria-label="Hide the setup checklist" onClick={() => { ls.set("ad-setup-hide", "1"); setHidden(true); }}><X size={16} aria-hidden="true" /></button></div>
        <p className="adx-check-sub">{doneN === steps.length ? "All done. You can hide this now." : `${doneN} of ${steps.length} done`}</p>
        <div className="adx-bar" role="progressbar" aria-valuemin={0} aria-valuemax={steps.length} aria-valuenow={doneN} aria-label="Setup progress"><i style={{ width: `${(doneN / steps.length) * 100}%` }} /></div>
        <ul>{steps.map((x) => <li key={x.key} className={x.done ? "done" : ""}>{x.done ? <CircleCheck size={18} aria-hidden="true" /> : <Circle size={18} aria-hidden="true" />}<span>{x.label}{x.done && <span className="sr-only"> (done)</span>}</span>{!x.done && <Button variant="ghost" size="sm" onClick={() => { x.mark?.(); go(x.tab); }}>Open</Button>}</li>)}</ul>
      </section>)}
      <section className="adx-block" aria-labelledby="adx-sales-h">
        <h2 id="adx-sales-h">Sales</h2>
        <div className="adx-stats stack"><StatCard loading={!s} label="Today" value={inrPaise(s ? s.bars[s.bars.length - 1]?.v ?? 0 : 0)} /><StatCard loading={!s} label="Last 7 days" value={inrPaise(sumLast(7))} /><StatCard loading={!s} label="Last 30 days" value={inrPaise(s?.rev ?? 0)} delta={s ? delta(s.rev, s.prevRev) : undefined} up={!!s && s.rev >= s.prevRev} hint={s ? `${plural(s.n, "order")}, ${s.n ? Math.round((s.cod / s.n) * 100) : 0}% cash on delivery` : undefined} /></div>
        <div className="adx-bars" role="img" aria-label="Sales for each of the last 14 days">{(s?.bars ?? Array.from({ length: 14 }, () => ({ label: 0, v: 0 }))).map((b, i) => <div key={i} title={s ? inrPaise(b.v) : undefined}><i style={{ height: `${s ? Math.max(2, (b.v / max) * 100) : 4}%` }} /><span>{s ? b.label : ""}</span></div>)}</div>
        {d?.truncated && <p className="adx-note">Totals cover the latest 20,000 orders in the period.</p>}
      </section>
    </aside>
    <section className="adx-block adx-recent" aria-labelledby="adx-recent-h">
      <div className="adx-block-head"><h2 id="adx-recent-h">Latest orders</h2><Button variant="ghost" size="sm" onClick={() => go("orders")}>See all orders</Button></div>
      <DataTable<Order> loading={!d} mobileCards rows={d?.recent ?? []} rowKey={(o) => o.id} onRowClick={(o) => go("orders", { q: o.id })} rowLabel={(o) => `Open order ${o.id}`}
        empty={<EmptyState icon={ShoppingBag} title="No orders yet" hint="Your first order will show up here. Place a test order to see how it looks." action={allowed("manual") ? <Button onClick={() => go("manual")}>Place a test order</Button> : undefined} />}
        columns={[{ key: "id", header: "Order", primary: true, render: (o) => <><b>{o.id}</b><small className="adx-sub">{when(o.createdAt)}</small></> }, { key: "who", header: "Customer", render: (o) => o.name || o.email }, { key: "pay", header: "Payment", render: (o) => (o.method === "cod" ? "Cash on delivery" : "Online") }, { key: "total", header: "Total", num: true, render: (o) => inrPaise(o.totalPaise) }, { key: "st", header: "Status", hideLabel: true, render: (o) => <StatusPill tone={ORDER_TONE[o.status] ?? "neutral"}>{LABEL(o.status)}</StatusPill> }]} />
    </section>
  </div>;
}

export const itemsText = (o: Order) => { const n = o.lines.reduce((a, l) => a + l.qty, 0); return o.lines.length ? `${o.lines[0].name}${o.lines.length > 1 ? ` +${o.lines.length - 1} more` : ""}${n > 1 ? ` (${n} items)` : ""}` : "–"; };
function OrderTable({ rows, onOpen }: { rows: Order[]; onOpen: (o: Order) => void }) {
  if (!rows.length) return <p className="ad-empty">No orders yet.</p>;
  return <Table><TableHeader><TableRow><TableHead>Order</TableHead><TableHead>Date</TableHead><TableHead>Customer</TableHead><TableHead>Total</TableHead><TableHead>Payment</TableHead><TableHead>Status</TableHead></TableRow></TableHeader>
    <TableBody>{rows.map((o) => <TableRow key={o.id} className="cursor-pointer" onClick={() => onOpen(o)}><TableCell className="font-medium">{o.id}</TableCell><TableCell>{when(o.createdAt)}</TableCell><TableCell>{o.name || o.email}</TableCell><TableCell>{inrPaise(o.totalPaise)}</TableCell><TableCell>{o.method === "cod" ? "COD" : "Online"}</TableCell><TableCell><Pill s={o.status} /></TableCell></TableRow>)}</TableBody></Table>;
}

export { Orders } from "./Orders";

export { default as Inventory } from "./Inventory";

export { Messages } from "./Messages";

export { default as Coupons } from "./Coupons";
export { default as Reviews } from "./Reviews";
export { Activity } from "./settings/Activity";
export { Settings } from "./settings/Settings";
