"use client";
// The Orders list, built around the daily job: pack, ship, confirm COD calls, watch what is on its way.
import { useEffect, useMemo, useRef, useState } from "react";
import { Check, ChevronRight, Download, PackageCheck, ShoppingBag, Truck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { inrPaise } from "../../lib/money";
import { normalizeRole } from "../../server/permissions";
import { isClaim } from "../../server/order-flow";
import { csvCell } from "./csv";
import { plainError } from "./plain";
import type { Api, Order } from "./AdminViews";
import OrderSheet, { localPatch, useOrderAction } from "./OrderSheet";
import { printSlips } from "./OrderTools";
import OrdersCleanup from "./OrdersCleanup";
import { DataTable, EmptyState, FilterBar, StatusPill, useConfirm, type Chip, type Col } from "./ui";
import { courierName, type Courier } from "../../server/couriers/model";
import { ageText, isLate, needsCodConfirm, nextStep, STATUS_TONE, statusLabel, stepRequest } from "./orders-model";

type Say = (t: string, bad?: boolean) => void;
type Page = { orders: Order[]; total: number; pages: number; role?: string };
const PER = 50, KEY = "adm-orders-filter";
// Chip key -> what to ask the server for. "pack" and "closed" are combined views, so they fetch all pages and are split here.
const SERVER: Record<string, string[]> = { all: [""], pack: ["ship"], toship: ["packed"], cod_confirm: ["cod_confirm"], shipped: ["shipped"], delivered: ["delivered"], closed: ["cancelled", "refunded"], awaiting_payment: ["awaiting_payment"], ndr: ["ndr"], rto: ["rto"] };
const LEGACY: Record<string, string> = { ship: "pack", packed: "toship", cancelled: "closed", refunded: "closed", placed: "all", paid: "all" };
const COMBINED = new Set(["pack", "closed"]);
const store = { get: () => { try { return sessionStorage.getItem(KEY); } catch { return null; } }, set: (v: string) => { try { sessionStorage.setItem(KEY, v); } catch { /* storage blocked */ } } };
const itemsShort = (o: Order) => { const n = o.lines.reduce((a, l) => a + l.qty, 0); return o.lines.length ? `${o.lines[0].name}${o.lines.length > 1 ? ` +${o.lines.length - 1} more` : ""}${n > 1 ? ` (${n} items)` : ""}` : "–"; };
const shippable = (o: Order) => !o.trackingRef && ["paid", "placed", "packed"].includes(o.status) && (o.method !== "cod" || !!o.codConfirmed);

const EMPTY: Record<string, { title: string; hint: string }> = {
  pack: { title: "Nothing to pack. You're caught up.", hint: "New paid orders and confirmed cash on delivery orders show up here." },
  toship: { title: "Nothing waiting for the courier.", hint: "Orders you have packed appear here until they are shipped." },
  cod_confirm: { title: "No calls to make.", hint: "Cash on delivery orders wait here until you have confirmed them with the customer." },
  shipped: { title: "Nothing is on its way.", hint: "Shipped orders stay here until they are delivered." },
  delivered: { title: "No delivered orders yet.", hint: "Orders land here once the customer has them." },
  closed: { title: "Nothing cancelled or refunded.", hint: "Cancelled and refunded orders are listed here." },
  awaiting_payment: { title: "Nobody is mid-payment.", hint: "Orders where the customer started paying but did not finish." },
  ndr: { title: "No failed deliveries.", hint: "Orders the courier could not hand over show here." },
  rto: { title: "Nothing is coming back.", hint: "Orders the courier is returning to you show here." },
  all: { title: "No orders yet.", hint: "When a customer buys, it appears here. You can also add one by hand from New order." },
};

export function Orders({ counts, tick, api, reload, say, initialQ, initialFilter }: { counts: Record<string, number>; tick: number; api: Api; reload: () => void; say: Say; initialQ: string; initialFilter?: string }) {
  const norm = (k: string) => { const m = LEGACY[k] ?? k; return SERVER[m] ? m : "pack"; };
  const start = () => norm(initialFilter || "pack");
  const restored = useRef(false);
  const [f, setF] = useState(start), [qi, setQi] = useState(initialQ), [q, setQ] = useState(initialQ), [page, setPage] = useState(1);
  const [data, setData] = useState<Page | null>(null), [err, setErr] = useState(false), [role, setRole] = useState(normalizeRole(undefined));
  const [open, setOpen] = useState<Order | null>(null), [patches, setPatches] = useState<Record<string, Partial<Order>>>({});
  const [sel, setSel] = useState<string[]>([]), [bulk, setBulk] = useState<string | null>(null), [results, setResults] = useState<{ title: string; rows: { id: string; ok: boolean; text: string }[] } | null>(null);
  const ask = useConfirm(), act = useOrderAction(api, say, reload);
  const [couriers, setCouriers] = useState<Courier[]>(["delhivery"]), many = couriers.length > 1; // which couriers are set up: with one, nothing about comparing is shown
  useEffect(() => { api("/api/admin/orders?view=couriers").then((r) => { if (r.ok && Array.isArray(r.data?.configured) && r.data.configured.length) setCouriers(r.data.configured); }); }, [api]);
  useEffect(() => { setQi(initialQ); setQ(initialQ); setPage(1); }, [initialQ]);
  useEffect(() => { if (initialFilter) { const m = LEGACY[initialFilter] ?? initialFilter; if (SERVER[m]) { setF(m); setPage(1); } } }, [initialFilter]);
  useEffect(() => { const t = setTimeout(() => { setQ(qi); setPage(1); }, 300); return () => clearTimeout(t); }, [qi]);
  useEffect(() => { if (!restored.current) { restored.current = true; const k = initialFilter ? null : store.get(); if (k && norm(k) !== f) { setF(norm(k)); return; } } if (!initialFilter) store.set(f); }, [f, initialFilter]);  
  const seq = useRef(0);
  useEffect(() => {
    const n = ++seq.current;
    (async () => {
      const kinds = SERVER[f] ?? [""];
      const acc: Order[] = []; let total = 0, pages = 1, r0: any = null;
      for (const kind of kinds) {
        for (let p = 1; p <= (COMBINED.has(f) ? 20 : 1); p++) {
          const r = await api(`/api/admin/orders?page=${COMBINED.has(f) ? p : page}&status=${kind}&q=${encodeURIComponent(q)}`);
          if (n !== seq.current) return;
          if (!r.ok) { setErr(true); return; }
          r0 = r0 ?? r.data; acc.push(...r.data.orders); total += COMBINED.has(f) ? 0 : r.data.total; pages = r.data.pages;
          if (!COMBINED.has(f) || p >= r.data.pages) break;
        }
      }
      let orders = acc;
      if (f === "pack") orders = acc.filter((o) => !needsCodConfirm(o)).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
      if (f === "closed") orders = acc.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      setErr(false); setRole(normalizeRole(r0?.role)); setPatches({});
      setData(COMBINED.has(f) ? { orders, total: orders.length, pages: Math.max(1, Math.ceil(orders.length / PER)) } : { orders, total, pages });
    })();
  }, [api, page, f, q, tick]);
  useEffect(() => { setSel([]); }, [page, f, q]);

  const merged = useMemo(() => (data?.orders ?? []).map((o) => ({ ...o, ...(patches[o.id] ?? {}) })), [data, patches]);
  const rows = COMBINED.has(f) ? merged.slice((page - 1) * PER, page * PER) : merged;
  const live = open ? merged.find((o) => o.id === open.id) ?? { ...open, ...(patches[open.id] ?? {}) } : null; // keeps the sheet up even if a change moves the order out of this filter
  const picked = rows.filter((o) => sel.includes(o.id) && shippable(o));
  const onLocal = (id: string, p: Partial<Order>) => setPatches((x) => ({ ...x, [id]: { ...x[id], ...p } }));

  // The same next step the sheet offers, run straight from the row. Confirming a COD order needs the call, so it opens the sheet.
  async function quick(o: Order) {
    const nx = nextStep(o, role, couriers);
    if (nx.key === "confirm" || (nx.key === "ship" && many)) return setOpen(o); // choosing a courier needs the sheet
    const req = stepRequest(nx.key); if (!req || !nx.allowed) return setOpen(o);
    if (nx.ask && !ask(nx.ask)) return;
    const r = await act.patch(o.id, req.body, nx.done);
    if (r.ok) onLocal(o.id, localPatch(nx.key, r.data?.awb, r.data?.courier));
  }

  async function runBulk(title: string, ids: string[], one: (id: string) => Promise<{ ok: boolean; text: string }>) {
    if (bulk) return;
    const out: { id: string; ok: boolean; text: string }[] = [];
    for (let i = 0; i < ids.length; i++) {
      setBulk(`${title} ${i + 1} of ${ids.length}…`);
      try { out.push({ id: ids[i], ...(await one(ids[i])) }); } catch { out.push({ id: ids[i], ok: false, text: "Could not reach the server. Check this order before repeating." }); }
    }
    setBulk(null); setSel([]); setResults({ title, rows: out });
    const bad = out.filter((r) => !r.ok).length;
    say(bad ? `${title}: ${out.length - bad} done, ${bad} need attention. See the list above the orders.` : `${title}: all ${out.length} done.`, bad > 0); reload();
  }
  const patchOne = async (id: string, body: object, okText: string) => { const r = await api("/api/admin/orders", { method: "PATCH", body: JSON.stringify({ id, ...body }) }); return { ok: r.ok, text: r.ok ? okText : plainError(r) }; };
  function shipAll() {
    const who = many ? "the cheapest courier for each" : courierName(couriers[0]);
    if (!ask(`Book shipments with ${who} for ${picked.length} order${picked.length > 1 ? "s" : ""}? Customers are emailed when each one is picked up.`)) return;
    runBulk("Shipping", picked.map((o) => o.id), async (id) => { const r = await api("/api/admin/orders", { method: "PATCH", body: JSON.stringify({ id, action: "ship" }) }); return { ok: r.ok, text: r.ok ? `Booked with ${courierName(r.data?.courier)}.` : plainError(r) }; });
  }
  function packAll() {
    const ids = picked.filter((o) => o.status !== "packed").map((o) => o.id);
    if (!ids.length) return say("Those are already packed.");
    runBulk("Marking packed", ids, (id) => patchOne(id, { status: "packed" }, "Packed."));
  }
  async function slipAll() {
    const list: [Order, any][] = []; const out: { id: string; ok: boolean; text: string }[] = [];
    setBulk("Preparing slips…");
    for (const o of picked) { const r = await api(`/api/admin/orders?address=${o.id}`); if (r.ok && r.data.address) { list.push([o, r.data.address]); out.push({ id: o.id, ok: true, text: "Slip ready." }); } else out.push({ id: o.id, ok: false, text: "No address found, so no slip was made." }); }
    setBulk(null);
    if (list.length && !printSlips(list)) { say("Your browser blocked the print window. Allow pop-ups for this site and try again.", true); return; }
    setResults({ title: "Pack slips", rows: out }); if (out.some((r) => !r.ok)) say("Some orders had no address. See the list above the orders.", true);
  }
  async function csv() {
    const all: Order[] = [];
    for (const kind of SERVER[f] ?? [""]) for (let p = 1; p <= 40; p++) { const r = await api(`/api/admin/orders?page=${p}&status=${kind}&q=${encodeURIComponent(q)}`); if (!r.ok) break; all.push(...r.data.orders); if (p >= r.data.pages) break; }
    const lines = [["Order", "Date", "Name", "Email", "City", "Pincode", "Method", "Status", "Items", "Total", "Tracking"], ...all.map((o) => [o.id, o.createdAt, o.name ?? "", o.email, o.city ?? "", o.pincode ?? "", o.method, o.status, o.lines.map((l) => `${l.name} x${l.qty}`).join("; "), String(o.totalPaise / 100), o.trackingRef ?? ""])];
    const blob = new Blob([lines.map((r) => r.map(csvCell).join(",")).join("\n")], { type: "text/csv" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "orders.csv"; a.click();
    say(`Exported ${all.length} order${all.length === 1 ? "" : "s"} to orders.csv.`);
  }

  const n = (k: string) => counts[k] ?? 0;
  const chips: Chip[] = [
    { key: "pack", label: "To pack", count: Math.max(0, n("ship") - n("cod_confirm")) },
    { key: "toship", label: "To ship", count: n("packed") },
    { key: "cod_confirm", label: "COD to confirm", count: n("cod_confirm") },
    { key: "shipped", label: "Shipped", count: n("shipped") },
    { key: "delivered", label: "Delivered", count: n("delivered") },
    { key: "closed", label: "Cancelled or refunded", count: n("cancelled") + n("refunded") },
    ...(["awaiting_payment", "ndr", "rto"] as const).filter((k) => n(k) > 0 || f === k).map((k) => ({ key: k, label: k === "awaiting_payment" ? "Awaiting payment" : k === "ndr" ? "Failed deliveries" : "Coming back", count: n(k) })),
    { key: "all", label: "All", count: n("all") },
  ];
  const selectable = rows.filter(shippable), allOn = selectable.length > 0 && selectable.every((o) => sel.includes(o.id));
  const from = data && data.total ? (page - 1) * PER + 1 : 0, to = data ? Math.min(page * PER, data.total) : 0;

  const cols: Col<Order>[] = [
    { key: "sel", width: "44px", hideLabel: true, actions: false, header: selectable.length ? <Checkbox aria-label="Select every order on this page that can be shipped" checked={allOn} onCheckedChange={() => setSel(allOn ? [] : selectable.map((o) => o.id))} /> : <span className="sr-only">Select</span>, render: (o) => <span onClick={(e) => e.stopPropagation()} className="adx-selcell">{shippable(o) ? <Checkbox aria-label={`Select ${o.id}`} checked={sel.includes(o.id)} onCheckedChange={() => setSel(sel.includes(o.id) ? sel.filter((x) => x !== o.id) : [...sel, o.id])} /> : null}</span> },
    { key: "id", header: "Order", primary: true, render: (o) => <span className="adx-oid"><b>{o.id}</b>{o.method === "cod" && <i className="adx-cod">COD</i>}</span> },
    { key: "status", header: "Status", render: (o) => <><StatusPill tone={needsCodConfirm(o) ? "warn" : STATUS_TONE[o.status] ?? "neutral"}>{needsCodConfirm(o) ? "Confirm with customer" : statusLabel(o.status)}</StatusPill>{o.trackingRef && <small className="adx-sub">{isClaim(o.trackingRef) ? "Booking with the courier…" : many || o.courier ? `${courierName(o.courier)} ${o.trackingRef}` : o.trackingRef}</small>}</> },
    { key: "cust", header: "Customer", render: (o) => <><span>{o.name || o.email}</span><small className="adx-sub">{[o.city, o.pincode].filter(Boolean).join(" ") || o.email}</small></> },
    { key: "items", header: "Items", render: (o) => <span className="adx-items">{itemsShort(o)}</span> },
    { key: "age", header: "Placed", render: (o) => <span className={isLate(o) ? "adx-late" : undefined}>{ageText(o.createdAt)}{isLate(o) && <small className="adx-sub">Waiting 2+ days</small>}</span> },
    { key: "total", header: "Total", num: true, render: (o) => inrPaise(o.totalPaise) },
    { key: "act", header: <span className="sr-only">Next step</span>, actions: true, hideLabel: true, width: "176px", render: (o) => { const nx = nextStep(o, role, couriers); const can = nx.allowed && (stepRequest(nx.key) || nx.key === "confirm"); return can ? <Button size="sm" className="adx-quick" disabled={!!act.busy || !!bulk} variant={nx.key === "confirm" ? "outline" : "default"} onClick={() => quick(o)} aria-label={`${nx.key === "confirm" ? "Call and confirm" : nx.label}, order ${o.id}`}>{nx.key === "confirm" ? "Call and confirm" : nx.label}</Button> : <span className="adx-quick-none" aria-label="Open order"><ChevronRight size={16} aria-hidden="true" /></span>; } },
  ];

  const emp = EMPTY[f] ?? EMPTY.all;
  const empty = err ? <EmptyState icon={ShoppingBag} title="Could not load orders." hint="Check your connection, then press Refresh at the top." /> :
    q ? <EmptyState icon={ShoppingBag} title={`No orders match "${q}".`} hint="Check the spelling, or search by order number, name, city, pincode or tracking number." action={<Button variant="outline" onClick={() => setQi("")}>Clear search</Button>} /> :
    <EmptyState icon={f === "pack" ? PackageCheck : f === "toship" || f === "shipped" ? Truck : ShoppingBag} title={emp.title} hint={emp.hint} action={f !== "all" ? <Button variant="outline" onClick={() => { setF("all"); setPage(1); }}>Show all orders</Button> : undefined} />;

  return <div className="adx-orders">
    <FilterBar search={{ value: qi, onChange: setQi, placeholder: "Search order, name, city, pincode or tracking", label: "Search orders" }} chips={chips} active={f} onChip={(k) => { setF(k); setPage(1); }} right={<Button variant="outline" onClick={csv}><Download size={16} aria-hidden="true" />Export CSV</Button>} />
    {results && <div className="adx-results" role="status"><div className="adx-results-h"><b>{results.title}: {results.rows.filter((r) => r.ok).length} done, {results.rows.filter((r) => !r.ok).length} need attention</b><Button size="sm" variant="ghost" onClick={() => setResults(null)}>Dismiss</Button></div>
      <ul>{results.rows.map((r) => <li key={r.id}><span>{r.id}</span><StatusPill tone={r.ok ? "ok" : "bad"}>{r.text}</StatusPill></li>)}</ul></div>}
    {role === "owner" && <OrdersCleanup api={api} say={say} reload={reload} tick={tick} />}
    <DataTable columns={cols} rows={rows} rowKey={(o) => o.id} onRowClick={(o) => setOpen(o)} rowLabel={(o) => `Open order ${o.id}`} loading={!data && !err} empty={empty} mobileCards />
    {data && data.total > PER && <div className="adx-pager"><span>{from}–{to} of {data.total}</span><span className="adx-pager-b"><Button variant="outline" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</Button><Button variant="outline" disabled={page >= data.pages} onClick={() => setPage(page + 1)}>Next</Button></span></div>}
    {picked.length > 0 && <div className="adx-bulk" role="region" aria-label="Selected orders"><span><b>{picked.length}</b> selected{many && <small className="adx-sub">Each order ships with the cheapest courier that delivers there.</small>}</span>
      <span className="adx-bulk-b"><Button disabled={!!bulk} onClick={shipAll}>{bulk ?? (many ? `Ship ${picked.length} (cheapest courier)` : `Ship ${picked.length} with ${courierName(couriers[0])}`)}</Button><Button variant="outline" disabled={!!bulk} onClick={packAll}><Check size={16} aria-hidden="true" />Mark packed</Button><Button variant="outline" disabled={!!bulk} onClick={slipAll}>Print slips</Button><Button variant="ghost" disabled={!!bulk} onClick={() => setSel([])}>Clear</Button></span></div>}
    {live && <OrderSheet couriers={couriers} o={live} role={role} api={api} reload={reload} say={say} close={() => setOpen(null)} onLocal={onLocal} />}
  </div>;
}
