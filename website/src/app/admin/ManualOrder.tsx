"use client";
import { useEffect, useMemo, useState } from "react";
import { inrPaise } from "../../lib/money";
import type { Api } from "./AdminViews";
import { Hint, Ic } from "./Icons";
import { useShop } from "../../site/catalog-context";

type Say = (t: string, bad?: boolean) => void;
type Opt = { key: string; label: string; price: number };
const SOURCES = ["WhatsApp", "Instagram", "Phone call", "Studio or event", "Other"];
const empty = { name: "", phone: "", email: "", line1: "", line2: "", city: "", state: "", pincode: "", note: "", ship: "", disc: "" };

export default function ManualOrder({ api, say, openOrders }: { api: Api; say: Say; openOrders: () => void }) {
  const FRAGRANCES = useShop().fragrances.map((x) => x.name);
  const [opts, setOpts] = useState<Opt[]>([]);
  const [rows, setRows] = useState<{ key: string; qty: string }[]>([{ key: "", qty: "1" }]);
  const [f, setF] = useState(empty), [source, setSource] = useState(SOURCES[0]), [payment, setPayment] = useState<"paid" | "cod">("paid"), [via, setVia] = useState("UPI");
  const [busy, setBusy] = useState(false), [done, setDone] = useState<{ id: string; total: number } | null>(null), [idem, setIdem] = useState(() => crypto.randomUUID());
  useEffect(() => { api("/api/admin/products").then((r) => r.ok && setOpts(r.data.items.flatMap((d: any) => (d.scents.length ? d.scents : [0]).map((s: number) => ({ key: `${d.id}-${s}-0`, label: `${d.name}${d.scents.length ? `, ${FRAGRANCES[s]}` : ""}${d.active ? "" : " (hidden)"}`, price: d.price }))))); }, [api]);
  const sub = useMemo(() => rows.reduce((n, r) => n + (opts.find((o) => o.key === r.key)?.price ?? 0) * (Number(r.qty) || 0), 0), [rows, opts]);
  const set = (k: keyof typeof empty) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setF({ ...f, [k]: e.target.value });

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const items = rows.filter((r) => r.key).map((r) => ({ key: r.key, qty: Number(r.qty) }));
    if (!items.length) return say("Add at least one product.", true);
    const body: Record<string, unknown> = { items, payment, source, name: f.name, phone: f.phone, email: f.email, line1: f.line1, line2: f.line2, city: f.city, state: f.state, pincode: f.pincode, note: f.note, idempotencyKey: idem };
    if (payment === "paid") body.paidVia = via;
    if (f.ship !== "") body.shippingRupees = Number(f.ship);
    if (f.disc !== "") body.discountRupees = Number(f.disc);
    setBusy(true); const r = await api("/api/admin/orders/manual", { method: "POST", body: JSON.stringify(body) }); setBusy(false);
    if (r.ok) { setDone({ id: r.data.id, total: r.data.totalPaise }); return; }
    say(r.data?.error === "out_of_stock" ? "One of those is out of stock. Check Inventory." : r.data?.error === "invalid" ? `Check: ${(r.data.fields ?? []).join(", ")}.` : "Could not save the order.", true);
  }
  if (done) return <div className="ad-panel"><h3>Order {done.id} saved</h3><p>Total {inrPaise(done.total)}. Stock is held. Find it in Orders to ship it, print the invoice or add tracking.</p>
    <div className="ad-tools"><button className="ad-btn pri" onClick={openOrders}>Go to Orders</button><button className="ad-btn" onClick={() => { setDone(null); setF(empty); setRows([{ key: "", qty: "1" }]); setIdem(crypto.randomUUID()); }}>Add another</button></div></div>;
  return <form onSubmit={save}>
    <div className="ad-panel"><h3>Products</h3>
      {rows.map((r, i) => <div className="ad-pair" key={i} style={{ gridTemplateColumns: "3fr 90px auto" }}>
        <select className="ad-in" aria-label="Product" value={r.key} onChange={(e) => setRows(rows.map((x, j) => (j === i ? { ...x, key: e.target.value } : x)))}><option value="">Choose a product</option>{opts.map((o) => <option key={o.key} value={o.key}>{o.label} ({inrPaise(o.price * 100)})</option>)}</select>
        <input className="ad-in" aria-label="Quantity" type="number" min={1} max={20} value={r.qty} onChange={(e) => setRows(rows.map((x, j) => (j === i ? { ...x, qty: e.target.value } : x)))} />
        <button type="button" className="ad-btn sm ic bad" title="Remove this product" aria-label="Remove this product" disabled={rows.length === 1} onClick={() => setRows(rows.filter((_, j) => j !== i))}><Ic n="trash" /></button></div>)}
      <button type="button" className="ad-btn sm" disabled={rows.length >= 30} onClick={() => setRows([...rows, { key: "", qty: "1" }])}>+ Add another product</button>
      <p style={{ margin: "10px 0 0" }}>Products total {inrPaise(sub * 100)}</p></div>
    <div className="ad-panel" style={{ marginTop: 12 }}><h3>Customer</h3><div className="ad-grid2">
      <div><label className="ad-lab" htmlFor="mo-name">Name</label><input id="mo-name" className="ad-in" required maxLength={80} value={f.name} onChange={set("name")} /></div>
      <div><label className="ad-lab" htmlFor="mo-phone">Mobile number</label><input id="mo-phone" className="ad-in" required inputMode="numeric" maxLength={10} pattern="[6-9][0-9]{9}" value={f.phone} onChange={set("phone")} /></div>
      <div><label className="ad-lab" htmlFor="mo-mail">Email (optional)</label><input id="mo-mail" className="ad-in" type="email" maxLength={120} value={f.email} onChange={set("email")} /></div>
      <div><label className="ad-lab" htmlFor="mo-pin">Pincode</label><input id="mo-pin" className="ad-in" required inputMode="numeric" maxLength={6} pattern="[1-9][0-9]{5}" value={f.pincode} onChange={set("pincode")} /></div>
      <div><label className="ad-lab" htmlFor="mo-l1">Address</label><input id="mo-l1" className="ad-in" required maxLength={120} value={f.line1} onChange={set("line1")} /></div>
      <div><label className="ad-lab" htmlFor="mo-l2">Address line 2 (optional)</label><input id="mo-l2" className="ad-in" maxLength={120} value={f.line2} onChange={set("line2")} /></div>
      <div><label className="ad-lab" htmlFor="mo-city">City</label><input id="mo-city" className="ad-in" required maxLength={60} value={f.city} onChange={set("city")} /></div>
      <div><label className="ad-lab" htmlFor="mo-state">State</label><input id="mo-state" className="ad-in" required maxLength={40} value={f.state} onChange={set("state")} /></div></div>
      <Hint label="No email?">Without an email, the customer gets no confirmation or shipping emails. Send them the tracking number yourself.</Hint></div>
    <div className="ad-panel" style={{ marginTop: 12 }}><h3>Payment and charges</h3><div className="ad-grid2">
      <div><label className="ad-lab" htmlFor="mo-src">Order came from</label><select id="mo-src" className="ad-in" value={source} onChange={(e) => setSource(e.target.value)}>{SOURCES.map((s) => <option key={s}>{s}</option>)}</select></div>
      <div><label className="ad-lab" htmlFor="mo-pay">Payment</label><select id="mo-pay" className="ad-in" value={payment} onChange={(e) => setPayment(e.target.value as "paid" | "cod")}><option value="paid">Already paid</option><option value="cod">Cash on delivery</option></select></div>
      {payment === "paid" && <div><label className="ad-lab" htmlFor="mo-via">Paid by</label><select id="mo-via" className="ad-in" value={via} onChange={(e) => setVia(e.target.value)}><option>UPI</option><option>Bank transfer</option><option>Cash</option></select></div>}
      <div><label className="ad-lab" htmlFor="mo-ship">Delivery charge, ₹ (blank = usual for pincode)</label><input id="mo-ship" className="ad-in" type="number" min={0} value={f.ship} onChange={set("ship")} /></div>
      <div><label className="ad-lab" htmlFor="mo-disc">Discount, ₹ (optional)</label><input id="mo-disc" className="ad-in" type="number" min={0} value={f.disc} onChange={set("disc")} /></div></div>
      <label className="ad-lab" htmlFor="mo-note">Internal note (optional)</label><input id="mo-note" className="ad-in" maxLength={500} value={f.note} onChange={set("note")} /></div>
    <div className="ad-sticky"><button className="ad-btn pri" disabled={busy}>{busy ? "Saving…" : "Save order"}</button></div>
  </form>;
}
