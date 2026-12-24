"use client";
// The order sheet: where the order is (stepper), the ONE next step as a big button, the details, a short history,
// and everything else (cancel, refund, slip, note, manual status) tucked in a "More" menu that only lists what is valid right now.
import { useEffect, useState } from "react";
import { Check, Ellipsis, ExternalLink, FileText, Mail, MessageCircle, Pencil, Phone, Printer, StickyNote, Undo2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { inrPaise } from "../../lib/money";
import { useShop } from "../../site/catalog-context";
import { can, mayRefund, type Role } from "../../server/permissions";
import { canMove, hasAwb, isClaim } from "../../server/order-flow";
import type { Api, Order } from "./AdminViews";
import { optionName } from "./Icons";
import { plainError } from "./plain";
import { AddressEditor, CancelOrder, PartialRefund, printSlip } from "./OrderTools";
import { InlineStatus, SidePanel, StatusPill, useConfirm } from "./ui";
import { COURIER_NAME, courierName, courierOf, trackUrl, type Courier } from "../../server/couriers/model";
import { checkAddress } from "../../server/address-check";
import AddressCheck from "./AddressCheck";
import CourierCompare, { defaultCourier, useQuotes } from "./CourierCompare";
import { ageText, isClosed, logText, manualStatuses, needsCodConfirm, nextStep, STATUS_TONE, statusLabel, stepRequest, STEPS, stepsDone, waLink, whenText, type Addr, type Next } from "./orders-model";

type Say = (t: string, bad?: boolean) => void;
type LogRow = { id: number; admin_email: string; action: string; target: string; detail: string; created_at: string };
type Tool = null | "address" | "partial" | "note" | "status" | "cancel" | "refund";

/** What changes on screen the moment an action succeeds, before the fresh copy arrives from the server. */
export const localPatch = (key: Next["key"], awb?: string, courier?: string): Partial<Order> => key === "confirm" ? { codConfirmed: true } : key === "pack" ? { status: "packed" } : key === "ship" ? { status: "packed", trackingRef: awb ?? "", courier: courier === "shadowfax" ? "shadowfax" : null } : key === "handoff" ? { status: "shipped" } : key === "deliver" ? { status: "delivered" } : {};

/** Runs one order change and reports it in words. Shared by the sheet and the quick buttons in the list. */
export function useOrderAction(api: Api, say: Say, reload: () => void) {
  const [busy, setBusy] = useState<string | null>(null);
  async function patch(id: string, body: object, okMsg: string): Promise<{ ok: boolean; data: any }> {
    if (busy) return { ok: false, data: null };
    setBusy(id);
    const r = await api("/api/admin/orders", { method: "PATCH", body: JSON.stringify({ id, ...body }) });
    setBusy(null);
    if (r.ok) say(r.data?.warning ? `${okMsg} ${r.data.warning}` : okMsg, !!r.data?.warning); else say(plainError(r), true);
    reload();
    return { ok: r.ok, data: r.data };
  }
  return { busy, patch };
}

export default function OrderSheet({ o, role, api, reload, say, close, onLocal, couriers = ["delhivery"] }: { o: Order; role: Role; api: Api; reload: () => void; say: Say; close: () => void; onLocal: (id: string, p: Partial<Order>) => void; couriers?: Courier[] }) {
  const fnames = useShop().fragrances.map((x) => x.name), ask = useConfirm();
  const [addr, setAddr] = useState<Addr | null>(null), [log, setLog] = useState<LogRow[] | null>(null), [tool, setTool] = useState<Tool>(null), [note, setNote] = useState(o.note ?? ""), [pick, setPick] = useState(""), [chosen, setChosen] = useState<Courier | null>(null);
  const { busy, patch } = useOrderAction(api, say, reload);
  useEffect(() => { setAddr(null); setTool(null); api(`/api/admin/orders?address=${o.id}`).then((r) => r.ok && setAddr(r.data.address)); }, [o.id, api]);
  useEffect(() => { setNote(o.note ?? ""); }, [o.id, o.note]);
  useEffect(() => {
    if (!can(role, "activity.view")) { setLog([]); return; }
    let live = true;
    api("/api/admin/activity").then((r) => live && setLog(r.ok ? (r.data.entries as LogRow[]).filter((e) => e.target === o.id).reverse() : []));
    return () => { live = false; };
  }, [api, role, o.id, o.status, o.trackingRef, o.codConfirmed, o.note]);

  const nx = nextStep(o, role, couriers), compare = couriers.length > 1 && nx.key === "ship" && nx.allowed, quotes = useQuotes(api, o.id, compare);
  useEffect(() => { setChosen(null); }, [o.id]);
  const eff: Courier = chosen && couriers.includes(chosen) ? chosen : couriers.includes(defaultCourier(quotes)) ? defaultCourier(quotes) : couriers[0] ?? "delhivery";
  const closed = isClosed(o), done = stepsDone(o), cod = o.method === "cod", awb = hasAwb(o.trackingRef);
  const canEditAddr = !o.trackingRef && ["awaiting_payment", "placed", "paid", "packed"].includes(o.status);
  const canRefund = o.method === "online" && ["paid", "packed", "shipped", "delivered", "cancelled"].includes(o.status);
  const ownerOnlyRefund = !can(role, "orders.refund") || role !== "owner";
  const canCancelShipment = awb && ["packed", "shipped"].includes(o.status);
  const canCancel = canMove(o.status, "cancelled") && o.status !== "cancelled";
  const manual = manualStatuses(o, role);

  async function go(n: Next) {
    if (!n.allowed) return;
    if (n.ask && !ask(n.ask)) return;
    const req = stepRequest(n.key); if (!req) return;
    const r = await patch(o.id, n.key === "ship" && compare ? { ...req.body, courier: eff } : req.body, n.key === "ship" && compare ? `Shipment booked with ${COURIER_NAME[eff]}. Next: print the slip and hand it over.` : n.done);
    if (r.ok) onLocal(o.id, localPatch(n.key, r.data?.awb, r.data?.courier));
  }
  async function run(body: object, okMsg: string, local: Partial<Order> = {}) { const r = await patch(o.id, body, okMsg); if (r.ok) onLocal(o.id, local); return r.ok; }

  const primary = nx.allowed && stepRequest(nx.key) ? <Button size="lg" className="adx-primary" disabled={!!busy || (compare && quotes === null)} onClick={() => go(nx)}>{busy ? "Working…" : compare ? `Ship with ${COURIER_NAME[eff]}` : nx.label}</Button> : null;
  const noPrimaryNote = !primary && (nx.key === "done" || nx.key === "closed");

  const footer = <div className="adm adx-ord-foot">
    {primary}
    {!primary && nx.key === "confirm" && !nx.allowed && <span className="adx-ord-why">{nx.hint}</span>}
    {noPrimaryNote && <span className="adx-ord-finished"><Check size={18} aria-hidden="true" />{nx.key === "done" ? "Done" : nx.label}</span>}
    {nx.key === "pack" && nx.allowed && <Button size="lg" variant="outline" disabled={!!busy} onClick={() => go(nextStep({ ...o, status: "packed" }, role, couriers))}>Pack and ship now</Button>}
    {o.status === "shipped" && <Button size="lg" variant="outline" asChild><a href={`/track?id=${o.id}`} target="_blank" rel="noreferrer">Track <ExternalLink size={14} aria-hidden="true" /></a></Button>}
    <DropdownMenu>
      <DropdownMenuTrigger asChild><Button size="lg" variant="outline" className="adx-more-btn" aria-label="More actions for this order"><Ellipsis size={18} aria-hidden="true" /><span>More</span></Button></DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="adx-menu">
        <DropdownMenuLabel>Order {o.id}</DropdownMenuLabel>
        {addr && <DropdownMenuItem onSelect={() => printSlip(o, addr)}><Printer aria-hidden="true" />Print slip and label</DropdownMenuItem>}
        <DropdownMenuItem asChild><a href={`/invoice/${o.id}?email=${encodeURIComponent(o.email)}`} target="_blank" rel="noreferrer"><FileText aria-hidden="true" />Invoice</a></DropdownMenuItem>
        <DropdownMenuItem asChild><a href={`/track?id=${o.id}`} target="_blank" rel="noreferrer"><ExternalLink aria-hidden="true" />Customer tracking page</a></DropdownMenuItem>
        {o.email && <DropdownMenuItem asChild><a href={mailTo(o, addr?.name || o.name || "", "hello")}><Mail aria-hidden="true" />Email customer</a></DropdownMenuItem>}
        {addr?.phone && <DropdownMenuItem asChild><a href={`tel:${addr.phone}`}><Phone aria-hidden="true" />Call customer</a></DropdownMenuItem>}
        <DropdownMenuSeparator />
        {can(role, "orders.manage") && <DropdownMenuItem onSelect={() => setTool("note")}><StickyNote aria-hidden="true" />{o.note ? "Edit internal note" : "Add internal note"}</DropdownMenuItem>}
        {can(role, "orders.manage") && addr && <DropdownMenuItem disabled={!canEditAddr} onSelect={() => setTool("address")}><Pencil aria-hidden="true" /><MenuText t="Edit delivery address" why={canEditAddr ? "" : o.trackingRef ? "Cancel the shipment first" : "Not possible for a finished order"} /></DropdownMenuItem>}
        {(canCancelShipment || canCancel || canRefund) && <DropdownMenuSeparator />}
        {canCancelShipment && can(role, "orders.ship") && <DropdownMenuItem variant="destructive" onSelect={() => { if (ask(`Cancel the ${courierName(o.courier)} shipment ${o.trackingRef}? The order goes back to packed.`)) run({ action: "cancel_shipment" }, "Shipment cancelled. It is back to packed: book it again when ready.", { trackingRef: "", ...(o.status === "shipped" ? { status: "packed" } : {}) }); }}>Cancel shipment</DropdownMenuItem>}
        {canCancel && can(role, "orders.manage") && <DropdownMenuItem variant="destructive" onSelect={() => setTool("cancel")}>Cancel order</DropdownMenuItem>}
        {canRefund && <DropdownMenuItem variant="destructive" disabled={ownerOnlyRefund} onSelect={() => setTool("refund")}><MenuText t={`Refund ${inrPaise(o.totalPaise)}`} why={ownerOnlyRefund ? "Only the owner can refund the full amount" : ""} /></DropdownMenuItem>}
        {canRefund && can(role, "orders.manage") && <DropdownMenuItem variant="destructive" disabled={!mayRefund(role, 100)} onSelect={() => setTool("partial")}><MenuText t="Refund part of it" why={!mayRefund(role, 100) ? "Only the owner or a manager can refund" : ""} /></DropdownMenuItem>}
        {manual.length > 0 && <><DropdownMenuSeparator /><DropdownMenuItem onSelect={() => { setPick(""); setTool("status"); }}><Undo2 aria-hidden="true" />Change status by hand</DropdownMenuItem></>}
      </DropdownMenuContent>
    </DropdownMenu>
  </div>;

  return (
    <SidePanel open onOpenChange={(v) => !v && close()} title={o.id} subtitle={`${ageText(o.createdAt)} · ${whenText(o.createdAt)}`} status={<span className="adm"><StatusPill tone={STATUS_TONE[o.status] ?? "neutral"}>{statusLabel(o.status)}</StatusPill></span>} footer={footer}>
      <div className="adm ad adx-ord">
        <Stepper o={o} done={done} closed={closed} />
        <section className={"adx-next" + (nx.allowed ? " go" : "")} aria-label="Next step">
          <p className="adx-next-t">{nx.title}</p>
          <p className="adx-next-h">{nx.hint}</p>
          {nx.key === "confirm" && addr && <div className="adx-next-acts">
            <Button variant="outline" asChild><a href={`tel:${addr.phone}`}><Phone size={16} aria-hidden="true" />Call {addr.phone}</a></Button>
            <Button variant="outline" asChild><a href={waLink(addr.phone)} target="_blank" rel="noreferrer"><MessageCircle size={16} aria-hidden="true" />WhatsApp</a></Button>
          </div>}
          {cod && o.codConfirmed && !o.trackingRef && !closed && o.status !== "delivered" && <div className="adx-next-acts"><InlineStatus tone="ok">Confirmed with the customer</InlineStatus>{can(role, "orders.manage") && <Button variant="ghost" disabled={!!busy} onClick={() => run({ codConfirmed: false }, "Marked as not confirmed.", { codConfirmed: false })}>Undo</Button>}</div>}
          {addr && !o.trackingRef && !closed && o.status !== "delivered" && <AddressCheck addr={addr} />}
          {addr && !o.trackingRef && !closed && o.status !== "delivered" && checkAddress(addr).length > 0 && <div className="adx-next-acts">
            {addr.phone && <Button variant="outline" asChild><a href={`tel:${addr.phone}`}><Phone size={16} aria-hidden="true" />Call</a></Button>}
            {can(role, "orders.manage") && canEditAddr && !o.trackingRef && <Button variant="outline" disabled={!!busy || !!o.addressRequested} onClick={async () => { const r = await api("/api/admin/orders", { method: "PATCH", body: JSON.stringify({ id: o.id, action: "request_address" }) }); if (r.ok) { onLocal(o.id, { addressRequested: true }); say(r.data.emailed ? "Asked the customer to complete the address. They have an email and a note in their account." : "Marked in their account. The email did not send, so call or write to them.", !r.data.emailed); } else say(r.data?.message ?? "Could not ask the customer.", true); }}><Mail size={16} aria-hidden="true" />{o.addressRequested ? "Asked. Waiting for the customer" : "Ask customer to fix address"}</Button>}
            {can(role, "orders.manage") && canEditAddr && <Button variant="outline" onClick={() => setTool("address")}><Pencil size={16} aria-hidden="true" />Edit address</Button>}
          </div>}
          {compare && <CourierCompare quotes={quotes} value={eff} onChange={setChosen} disabled={!!busy} charged={o.shippingPaise + o.codFeePaise} />}
          {o.trackingRef && !isClaim(o.trackingRef) && <p className="adx-awb">{courierName(o.courier)} tracking number <b>{o.trackingRef}</b> <a href={trackUrl(courierOf(o), o.trackingRef)} target="_blank" rel="noreferrer">Track with {courierName(o.courier)} <ExternalLink size={12} aria-hidden="true" /></a></p>}
          {cod && o.status === "shipped" && <p className="adx-awb">Cash on delivery: the courier collects <b>{inrPaise(o.totalPaise)}</b>.</p>}
        </section>

        {tool === "address" && addr && <AddressEditor o={o} addr={addr} api={api} say={say} reload={reload} onClose={() => setTool(null)} />}
        {tool === "cancel" && <CancelOrder o={o} mode="cancel" busy={!!busy} onClose={() => setTool(null)} onGo={async (reason) => { if (await run({ status: "cancelled", ...(reason ? { reason } : {}) }, "Order cancelled. The items are back in stock.", { status: "cancelled" })) setTool(null); }} />}
        {tool === "refund" && <CancelOrder o={o} mode="refund" busy={!!busy} onClose={() => setTool(null)} onGo={async (reason) => { if (await run({ action: "refund", ...(reason ? { reason } : {}) }, "Refund sent. The customer has been emailed.", { status: "refunded" })) setTool(null); }} />}
        {tool === "partial" && <PartialRefund o={o} api={api} say={say} reload={reload} onClose={() => setTool(null)} />}
        {tool === "note" && <section className="adx-tool" aria-label="Internal note"><h3>Internal note <small>Never shown to the customer</small></h3>
          <textarea className="ad-in" rows={3} maxLength={2000} aria-label="Internal note" value={note} onChange={(e) => setNote(e.target.value)} />
          <div className="adx-tool-acts"><Button disabled={!!busy || note === (o.note ?? "")} onClick={async () => { if (await run({ note }, "Note saved.", { note })) setTool(null); }}>Save note</Button><Button variant="outline" onClick={() => { setNote(o.note ?? ""); setTool(null); }}>Cancel</Button></div></section>}
        {tool === "status" && <section className="adx-tool" aria-label="Change status by hand"><h3>Change status by hand</h3>
          <p className="adx-tool-p">Use the big button for the normal steps. This skips them. Setting Shipped or Delivered emails the customer, and Cancelled puts the stock back.</p>
          <label className="adx-lab" htmlFor="adx-st">New status</label>
          <select id="adx-st" className="ad-in" value={pick} onChange={(e) => setPick(e.target.value)}><option value="">Choose a status</option>{manual.map((s) => <option key={s} value={s}>{statusLabel(s)}</option>)}</select>
          <div className="adx-tool-acts"><Button disabled={!!busy || !pick} onClick={async () => { if (!ask(`Change ${o.id} from ${statusLabel(o.status).toLowerCase()} to ${statusLabel(pick).toLowerCase()} by hand?`)) return; if (await run({ status: pick }, `Status is now ${statusLabel(pick).toLowerCase()}.`, { status: pick })) setTool(null); }}>Change status</Button><Button variant="outline" onClick={() => setTool(null)}>Cancel</Button></div></section>}

        {o.note && tool !== "note" && <section className="adx-notebox"><b>Internal note</b><p>{o.note}</p></section>}

        <section className="adx-ord-sec"><h3>Customer</h3>
          <p className="adx-cust"><b>{addr?.name || o.name || "Customer"}</b><span>{o.email}</span></p>
          {addr ? <p className="adx-addr">{addr.phone && <a href={`tel:${addr.phone}`}>{addr.phone}</a>}<br />{[addr.line1, addr.line2, addr.city, addr.state, addr.pincode].filter(Boolean).join(", ")}</p> : <p className="adx-addr mute">Loading address…</p>}
        </section>

        <section className="adx-ord-sec"><h3>Items</h3>
          <ul className="adx-lines">{o.lines.map((l, i) => <li key={i}><span>{l.name}{optionName(l.option, fnames) ? `, ${optionName(l.option, fnames)}` : ""} <i>× {l.qty}</i></span><span>{inrPaise(l.unitPaise * l.qty)}</span></li>)}</ul>
          <dl className="adx-sums">
            <div><dt>Subtotal</dt><dd>{inrPaise(o.subtotalPaise)}</dd></div>
            {!!o.discountPaise && <div><dt>Discount{o.couponCode ? ` (${o.couponCode})` : ""}</dt><dd>-{inrPaise(o.discountPaise)}</dd></div>}
            <div><dt>Shipping</dt><dd>{o.shippingPaise ? inrPaise(o.shippingPaise) : "Free"}</dd></div>
            {o.codFeePaise > 0 && <div><dt>Cash on delivery fee</dt><dd>{inrPaise(o.codFeePaise)}</dd></div>}
            <div className="tot"><dt>Total <small>{cod ? "cash on delivery" : "paid online"}</small></dt><dd>{inrPaise(o.totalPaise)}</dd></div>
          </dl>
        </section>

        <section className="adx-ord-sec"><h3>History</h3><Timeline o={o} log={log} /></section>
      </div>
    </SidePanel>
  );
}

const MenuText = ({ t, why }: { t: string; why?: string }) => <span className="adx-mi"><b>{t}</b>{why && <small>{why}</small>}</span>;

function Stepper({ o, done, closed }: { o: Order; done: number; closed: boolean }) {
  const first = o.method === "online" && o.status !== "awaiting_payment" ? "Paid" : o.status === "awaiting_payment" ? "Awaiting payment" : "Placed";
  return <div className="adx-stepwrap">
    {closed && <div className="adx-closedtag"><StatusPill tone="bad">{statusLabel(o.status)}</StatusPill><span>{o.status === "cancelled" ? "Stopped before delivery." : "Money returned to the customer."}</span></div>}
    <ol className={"adx-steps" + (closed ? " closed" : "")} aria-label="Order progress">
      {STEPS.map((s, i) => { const st = closed ? "todo" : i < done ? "done" : i === done ? "now" : "todo"; return <li key={s} data-state={st} aria-current={st === "now" ? "step" : undefined}>
        <span className="adx-dot">{st === "done" ? <Check size={14} strokeWidth={3} aria-hidden="true" /> : i + 1}</span>
        <span className="adx-sname">{i === 0 ? first : s}<span className="sr-only">{st === "done" ? ", done" : st === "now" ? ", next" : ""}</span></span></li>; })}
    </ol>
  </div>;
}

/** What happened, oldest first. Dated lines come from the activity log (owners and managers); everyone still sees the order's state. */
function Timeline({ o, log }: { o: Order; log: LogRow[] | null }) {
  const rows: { text: string; at?: string; who?: string }[] = [{ text: `Order placed${o.method === "cod" ? " (cash on delivery)" : ""}`, at: o.createdAt }];
  if (log && log.length) for (const e of log) rows.push({ text: logText(e.action, e.detail), at: e.created_at, who: e.admin_email });
  else if (log) { // no log to show: say what we know from the order itself, without dates
    if (o.method === "online" && o.status !== "awaiting_payment") rows.push({ text: "Paid online" });
    if (o.method === "cod" && o.codConfirmed) rows.push({ text: "Confirmed with the customer" });
    if (hasAwb(o.trackingRef)) rows.push({ text: `Shipment booked, tracking ${o.trackingRef}` });
    if (["shipped", "delivered"].includes(o.status)) rows.push({ text: "Shipped" });
    if (o.status === "delivered") rows.push({ text: "Delivered" });
    if (isClosed(o)) rows.push({ text: statusLabel(o.status) });
  }
  const shown = rows.length > 9 ? [rows[0], ...rows.slice(-8)] : rows;
  return <>
    {log === null && <p className="adx-addr mute">Loading history…</p>}
    <ol className="adx-hist">{shown.map((r, i) => <li key={i}><span className="adx-tl-dot" aria-hidden="true" /><div><span>{r.text}</span>{(r.at || r.who) && <small>{r.at && <time dateTime={r.at}>{whenText(r.at)}</time>}{r.who ? ` · ${r.who}` : ""}</small>}</div></li>)}</ol>
    {log && log.length === 0 && !can("manager", "activity.view") ? null : null}
  </>;
}

/** A ready-to-send email to the customer about this order. "address" asks for the full address and a landmark. */
function mailTo(o: { id: string; email: string }, name: string, kind: "address" | "hello") {
  const first = name.trim().split(/\s+/)[0] || "there";
  const subject = kind === "address" ? `Your 22° North order ${o.id}: we need your full address` : `Your 22° North order ${o.id}`;
  const body = kind === "address"
    ? `Hi ${first},\n\nThank you for your order ${o.id}. Before we can ship it, could you reply with your full delivery address (house or flat number, street, area) and a nearby landmark?\n\nWe will send it out as soon as we hear from you.\n\nWarm regards,\n22° North`
    : `Hi ${first},\n\nA quick note about your order ${o.id}.\n\nWarm regards,\n22° North`;
  return `mailto:${o.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}
