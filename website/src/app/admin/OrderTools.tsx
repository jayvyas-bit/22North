"use client";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Field, useConfirm } from "./ui";
import { REASONS, REASON_CODES, type Reason } from "../../server/cancel-reasons";
import { inrPaise } from "../../lib/money";
import type { Api, Order } from "./AdminViews";
import { plainError } from "./plain";

type Addr = { name: string; phone: string; line1: string; line2: string; city: string; state: string; pincode: string };
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]!));

// Opens a printable page: a packing slip (what to put in the box) and a shipping label (where it goes) on one sheet.
export function printSlip(o: Order, a: Addr) { return printSlips([[o, a]]); }
// Many orders on one document, one slip and label per page, so a whole batch prints in one go.
export function printSlips(list: [Order, Addr][]) {
  const from = process.env.NEXT_PUBLIC_STUDIO_ADDRESS ?? "";
  const w = window.open("", "_blank"); if (!w || !list.length) return false;
  const one = ([o, a]: [Order, Addr]) => `<section class="pg">
    <div class="lab"><small>SHIP TO</small><div class="big">${esc(a.name)}</div>${esc([a.line1, a.line2].filter(Boolean).join(", "))}<br>${esc(a.city)}, ${esc(a.state)} <b>${esc(a.pincode)}</b><br>Phone: ${esc(a.phone)}
      <hr><small>FROM</small><br>22° North${from ? "<br>" + esc(from) : ""}<hr><b>${esc(o.id)}</b>${o.trackingRef ? ` · AWB ${esc(o.trackingRef)}` : ""}<br>${o.method === "cod" ? `<span class="big">COLLECT ${esc(inrPaise(o.totalPaise))} (COD)</span>` : "PREPAID"}</div>
    <h1>Packing slip</h1><small>Order ${esc(o.id)} · ${esc(new Date(o.createdAt).toLocaleDateString("en-IN"))}</small>
    <table><tr><th>Item</th><th>Qty</th></tr>${o.lines.map((l) => `<tr><td>${esc(l.name)}${l.option && !/^\d+$/.test(l.option) ? ` <small>${esc(l.option)}</small>` : ""}</td><td>${l.qty}</td></tr>`).join("")}</table>
    <p>Thank you for choosing 22° North.</p></section>`;
  w.document.write(`<!doctype html><title>Pack slips</title><style>
    body{font:14px/1.5 system-ui,sans-serif;color:#000;margin:24px}h1{font-size:18px;margin:0 0 4px}.lab{border:2px solid #000;padding:16px;margin-bottom:24px;max-width:460px}
    .big{font-size:18px;font-weight:700}table{border-collapse:collapse;width:100%;max-width:560px}td,th{border-bottom:1px solid #ccc;padding:6px;text-align:left}small{color:#555}.pg{break-after:page;margin-bottom:32px}@media print{button{display:none}}</style>
    <button onclick="print()">Print</button>${list.map(one).join("")}`);
  w.document.close(); return true;
}

type Say = (t: string, bad?: boolean) => void;
/** Posts to the order-edit route and turns every refusal into a sentence that says what to do. `done` runs after a success. */
function useEdit(o: Order, api: Api, say: Say, reload: () => void) {
  const [busy, setBusy] = useState(false);
  async function send(body: object, ok: string, done: () => void) {
    if (busy) return;
    setBusy(true);
    const r = await api("/api/admin/orders/edit", { method: "POST", body: JSON.stringify({ id: o.id, ...body }) });
    setBusy(false);
    if (r.ok) { say(r.data?.warning ? `${ok} ${r.data.warning}` : ok, !!r.data?.warning); done(); reload(); return; }
    const e = r.data?.error;
    say(r.data?.message ? r.data.message : e === "already_shipped" ? "Cancel the shipment first, then edit the address." : e === "too_much" ? `You can refund at most ${inrPaise(r.data.leftPaise)} more.` : e === "not_refundable" ? "This payment cannot be refunded here." : e === "refund_failed" ? `Razorpay refused it: ${r.data.detail ?? "no detail"}` : plainError(r), true);
    if (e === "refund_unconfirmed") reload();
  }
  return { busy, send };
}

/** Change where the parcel goes. Only before a shipment exists. */
export function AddressEditor({ o, addr, api, say, reload, onClose }: { o: Order; addr: Addr; api: Api; say: Say; reload: () => void; onClose: () => void }) {
  const [edit, setEdit] = useState<Addr>({ ...addr }), { busy, send } = useEdit(o, api, say, reload);
  const f = (k: keyof Addr, label: string) => <Field label={label}><input className="ad-in" value={edit[k]} onChange={(e) => setEdit({ ...edit, [k]: e.target.value })} /></Field>;
  return <section className="adx-tool" aria-label="Edit delivery address">
    <h3>Edit delivery address</h3>
    <div className="adx-tool-grid">{f("name", "Name")}{f("phone", "Phone")}{f("line1", "Address line 1")}{f("line2", "Address line 2 (optional)")}{f("city", "City")}{f("state", "State")}{f("pincode", "Pincode")}</div>
    <div className="adx-tool-acts"><Button disabled={busy} onClick={() => send({ action: "address", address: edit }, "Address updated.", onClose)}>{busy ? "Saving…" : "Save address"}</Button><Button variant="outline" onClick={onClose}>Cancel</Button></div>
  </section>;
}

/** Give back part of the money. Asks first, because it cannot be undone. */
export function PartialRefund({ o, api, say, reload, onClose }: { o: Order; api: Api; say: Say; reload: () => void; onClose: () => void }) {
  const [amt, setAmt] = useState(""), ask = useConfirm(), { busy, send } = useEdit(o, api, say, reload);
  const n = Number(amt), ok = n >= 1;
  return <section className="adx-tool" aria-label="Refund part of the order">
    <h3>Refund part of this order</h3>
    <Field label="Amount to refund, in rupees" hint={`The order total is ${inrPaise(o.totalPaise)}. The customer is emailed.`}><input className="ad-in" inputMode="decimal" placeholder="For example 250" value={amt} onChange={(e) => setAmt(e.target.value.replace(/[^\d.]/g, ""))} style={{ maxWidth: 200 }} /></Field>
    <div className="adx-tool-acts"><Button variant="outline" className="adx-danger" disabled={busy || !ok} onClick={() => ask(`Refund ₹${amt} to the customer for ${o.id}? This cannot be undone.`) && send({ action: "partial_refund", amountPaise: Math.round(n * 100) }, "Part refund sent. The customer has been emailed.", onClose)}>{busy ? "Refunding…" : `Refund ₹${amt || "…"}`}</Button><Button variant="outline" onClick={onClose}>Cancel</Button></div>
  </section>;
}

/** Cancel or fully refund, and say why. The reason is one calm sentence in the customer's email; "no reason" adds nothing. */
export function CancelOrder({ o, mode, busy, onGo, onClose }: { o: Order; mode: "cancel" | "refund"; busy: boolean; onGo: (reason: Reason | "") => void; onClose: () => void }) {
  const [reason, setReason] = useState<Reason | "">(""), ask = useConfirm(), refund = mode === "refund";
  const codes = REASON_CODES.filter((c) => !(refund && c === "unconfirmed"));
  const title = refund ? `Refund ${inrPaise(o.totalPaise)}` : "Cancel this order";
  return <section className="adx-tool" aria-label={title}>
    <h3>{title}</h3>
    <Field label="Why (the customer reads this)" hint={reason ? `They will read: "${REASONS[reason].line}"` : "Leave it empty to say nothing about why."}>
      <select className="ad-in" value={reason} onChange={(e) => setReason(e.target.value as Reason | "")} style={{ maxWidth: 360 }}>
        <option value="">No reason</option>{codes.map((c) => <option key={c} value={c}>{REASONS[c].label}</option>)}
      </select>
    </Field>
    <div className="adx-tool-acts">
      <Button variant="outline" className="adx-danger" disabled={busy} onClick={() => ask(refund ? `Refund ${inrPaise(o.totalPaise)} to the customer for ${o.id}? This cannot be undone.` : `Cancel order ${o.id}? The items go back into stock and the customer is emailed.`) && onGo(reason)}>{busy ? "Working…" : refund ? "Refund and email" : "Cancel and email"}</Button>
      <Button variant="outline" onClick={onClose}>Keep the order</Button>
    </div>
  </section>;
}
