"use client";
import { plainError } from "./plain";
import { useEffect, useMemo, useState } from "react";
import { inrPaise } from "../../lib/money";
import type { Api } from "./AdminViews";
import { CircleCheck, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, FormSection, InlineStatus } from "./ui";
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
  useEffect(() => { api("/api/admin/products").then((r) => r.ok && setOpts(r.data.items.flatMap((d: any) => (d.scents.length ? d.scents : [0]).map((s: number) => ({ key: `${d.id}-${s}-0`, label: `${d.name}${d.scents.length ? `, ${FRAGRANCES[s]}` : ""}${d.active ? "" : " (hidden)"}`, price: d.scentPrices?.[s] ?? d.price }))))); }, [api]);
  const sub = useMemo(() => rows.reduce((n, r) => n + (opts.find((o) => o.key === r.key)?.price ?? 0) * (Number(r.qty) || 0), 0), [rows, opts]);
  const set = (k: keyof typeof empty) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setF({ ...f, [k]: e.target.value });

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const items = rows.filter((r) => r.key).map((r) => ({ key: r.key, qty: Number(r.qty) }));
    if (busy) return;
    if (!items.length) return say("Add at least one product.", true);
    const body: Record<string, unknown> = { items, payment, source, name: f.name, phone: f.phone, email: f.email, line1: f.line1, line2: f.line2, city: f.city, state: f.state, pincode: f.pincode, note: f.note, idempotencyKey: idem };
    if (payment === "paid") body.paidVia = via;
    if (f.ship !== "") body.shippingRupees = Number(f.ship);
    if (f.disc !== "") body.discountRupees = Number(f.disc);
    setBusy(true); const r = await api("/api/admin/orders/manual", { method: "POST", body: JSON.stringify(body) }); setBusy(false);
    if (r.ok) { setDone({ id: r.data.id, total: r.data.totalPaise }); return; }
    say(r.data?.error === "invalid" ? `Check: ${(r.data.fields ?? []).join(", ")}.` : plainError(r, "Could not save the order."), true);
  }
  if (done) return <div className="adx-done" role="status"><span className="adx-done-ic" aria-hidden="true"><CircleCheck size={28} strokeWidth={1.6} /></span>
    <h2>Order {done.id} saved</h2><p>Total {inrPaise(done.total)}. The stock is held. Open it in Orders to pack and ship it, print the invoice or add tracking.</p>
    <div className="adx-done-acts"><Button size="lg" onClick={openOrders}>Go to Orders</Button><Button size="lg" variant="outline" onClick={() => { setDone(null); setF(empty); setRows([{ key: "", qty: "1" }]); setIdem(crypto.randomUUID()); }}>Add another order</Button></div></div>;
  return <form onSubmit={save} className="adx-mform">
    <FormSection title="What they ordered" description="Add each product and how many.">
      <div className="adx-mrows">{rows.map((r, i) => <div className="adx-mrow" key={i}>
        <Field label={i === 0 ? "Product" : `Product ${i + 1}`}><select className="ad-in" value={r.key} onChange={(e) => setRows(rows.map((x, j) => (j === i ? { ...x, key: e.target.value } : x)))}><option value="">Choose a product</option>{opts.map((o) => <option key={o.key} value={o.key}>{o.label} ({inrPaise(o.price * 100)})</option>)}</select></Field>
        <Field label="How many"><input className="ad-in" type="number" min={1} max={20} value={r.qty} onChange={(e) => setRows(rows.map((x, j) => (j === i ? { ...x, qty: e.target.value } : x)))} /></Field>
        <Button type="button" variant="outline" className="adx-mrow-x" aria-label={`Remove product ${i + 1}`} disabled={rows.length === 1} onClick={() => setRows(rows.filter((_, j) => j !== i))}><Trash2 size={16} aria-hidden="true" /></Button></div>)}</div>
      <div className="adx-mrow-foot"><Button type="button" variant="outline" disabled={rows.length >= 30} onClick={() => setRows([...rows, { key: "", qty: "1" }])}><Plus size={16} aria-hidden="true" />Add another product</Button><span>Products total <b>{inrPaise(sub * 100)}</b></span></div>
    </FormSection>
    <FormSection title="Who it goes to" columns={2} description="The courier uses this address.">
      <Field label="Name" required><input className="ad-in" required maxLength={80} value={f.name} onChange={set("name")} autoComplete="off" /></Field>
      <Field label="Mobile number" required hint="10 digits, no +91"><input className="ad-in" required inputMode="numeric" maxLength={10} pattern="[6-9][0-9]{9}" value={f.phone} onChange={set("phone")} /></Field>
      <Field label="Email" hint="Without an email the customer gets no confirmation or shipping emails. Send them the tracking number yourself."><input className="ad-in" type="email" maxLength={120} value={f.email} onChange={set("email")} /></Field>
      <Field label="Pincode" required><input className="ad-in" required inputMode="numeric" maxLength={6} pattern="[1-9][0-9]{5}" value={f.pincode} onChange={set("pincode")} /></Field>
      <Field label="Address" required><input className="ad-in" required maxLength={120} value={f.line1} onChange={set("line1")} /></Field>
      <Field label="Address line 2"><input className="ad-in" maxLength={120} value={f.line2} onChange={set("line2")} /></Field>
      <Field label="City" required><input className="ad-in" required maxLength={60} value={f.city} onChange={set("city")} /></Field>
      <Field label="State" required><input className="ad-in" required maxLength={40} value={f.state} onChange={set("state")} /></Field>
    </FormSection>
    <FormSection title="Payment and charges" columns={2}>
      <Field label="Order came from"><select className="ad-in" value={source} onChange={(e) => setSource(e.target.value)}>{SOURCES.map((s) => <option key={s}>{s}</option>)}</select></Field>
      <Field label="Payment" hint={payment === "cod" ? "You will confirm it with the customer by phone before it ships." : "The order starts as paid and goes straight to your pack list."}><select className="ad-in" value={payment} onChange={(e) => setPayment(e.target.value as "paid" | "cod")}><option value="paid">Already paid</option><option value="cod">Cash on delivery</option></select></Field>
      {payment === "paid" && <Field label="Paid by"><select className="ad-in" value={via} onChange={(e) => setVia(e.target.value)}><option>UPI</option><option>Bank transfer</option><option>Cash</option></select></Field>}
      <Field label="Delivery charge, in rupees" hint="Leave empty for the usual charge for the pincode."><input className="ad-in" type="number" min={0} value={f.ship} onChange={set("ship")} /></Field>
      <Field label="Discount, in rupees"><input className="ad-in" type="number" min={0} value={f.disc} onChange={set("disc")} /></Field>
      <Field label="Internal note" hint="Only you see this."><input className="ad-in" maxLength={500} value={f.note} onChange={set("note")} /></Field>
    </FormSection>
    <div className="adx-savebar dirty adx-msave"><span className="adx-savebar-msg">{busy ? <InlineStatus tone="info">Saving the order…</InlineStatus> : <span>Saving holds the stock and adds it to Orders.</span>}</span><Button size="lg" type="submit" disabled={busy}>{busy ? "Saving…" : "Save order"}</Button></div>
  </form>;
}
