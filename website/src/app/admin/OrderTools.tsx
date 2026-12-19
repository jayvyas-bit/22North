"use client";
import { useState } from "react";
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

export default function OrderTools({ o, addr, api, say, reload }: { o: Order; addr: Addr | null; api: Api; say: (t: string, bad?: boolean) => void; reload: () => void }) {
  const [edit, setEdit] = useState<Addr | null>(null), [amt, setAmt] = useState(""), [busy, setBusy] = useState(false);
  const canEdit = !o.trackingRef && ["awaiting_payment", "placed", "paid", "packed"].includes(o.status);
  const canRefund = o.method === "online" && ["paid", "packed", "shipped", "delivered", "cancelled"].includes(o.status);
  async function send(body: object, ok: string) {
    setBusy(true);
    const r = await api("/api/admin/orders/edit", { method: "POST", body: JSON.stringify({ id: o.id, ...body }) });
    setBusy(false);
    if (r.ok) { say(r.data?.warning ? `${ok} ${r.data.warning}` : ok, !!r.data?.warning); setEdit(null); setAmt(""); reload(); return; }
    const e = r.data?.error;
    say(r.data?.message ? r.data.message : e === "already_shipped" ? "Cancel the shipment first, then edit the address." : e === "too_much" ? `You can refund at most ${inrPaise(r.data.leftPaise)} more.` : e === "not_refundable" ? "This payment cannot be refunded here." : e === "refund_failed" ? `Razorpay refused it: ${r.data.detail ?? "no detail"}` : plainError(r), true);
    if (e === "refund_unconfirmed") reload();
  }
  const f = (k: keyof Addr, label: string) => <label style={{ display: "block", marginTop: 6 }}><span className="ad-lab">{label}</span><input className="ad-in" value={edit![k]} onChange={(e) => setEdit({ ...edit!, [k]: e.target.value })} /></label>;
  return (
    <div className="ad-panel"><h3>Edit order</h3>
      <div className="ad-tools">
        {addr && <button className="ad-btn" onClick={() => printSlip(o, addr)}>Print slip and label</button>}
        {canEdit && addr && !edit && <button className="ad-btn" onClick={() => setEdit({ ...addr })}>Edit address</button>}
      </div>
      {!canEdit && !o.trackingRef ? null : !canEdit && <p style={{ color: "var(--ad-mute)", fontSize: 12, margin: "8px 0 0" }}>Cancel the shipment to edit the address.</p>}
      {edit && <div style={{ marginTop: 8 }}>{f("name", "Name")}{f("phone", "Phone")}{f("line1", "Address line 1")}{f("line2", "Address line 2")}{f("city", "City")}{f("state", "State")}{f("pincode", "Pincode")}
        <div className="ad-tools" style={{ marginTop: 8 }}><button className="ad-btn pri" disabled={busy} onClick={() => send({ action: "address", address: edit }, "Address updated.")}>Save address</button><button className="ad-btn" onClick={() => setEdit(null)}>Cancel</button></div></div>}
      {canRefund && <div style={{ marginTop: 12 }}><label className="ad-lab" htmlFor="ad-pr">Partial refund (rupees)</label>
        <div className="ad-tools"><input id="ad-pr" className="ad-in" inputMode="decimal" placeholder="e.g. 250" value={amt} onChange={(e) => setAmt(e.target.value.replace(/[^\d.]/g, ""))} style={{ maxWidth: 140 }} />
          <button className="ad-btn bad" disabled={busy || !(Number(amt) >= 1)} onClick={() => window.confirm(`Refund ₹${amt} to the customer for ${o.id}? This cannot be undone.`) && send({ action: "partial_refund", amountPaise: Math.round(Number(amt) * 100) }, "Partial refund sent.")}>Refund part</button></div></div>}
    </div>
  );
}
