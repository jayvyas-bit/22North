"use client";
import { Button, TextField } from "../../ui";
import { useState } from "react";
import PageChrome from "../../site/PageChrome";

const LABEL: Record<string, string> = { awaiting_payment: "Waiting for payment", placed: "Order placed", paid: "Paid", packed: "Packed", shipped: "Shipped", delivered: "Delivered", cancelled: "Cancelled", refunded: "Refunded" };
const FLOW = ["placed", "packed", "shipped", "delivered"];

export default function Track() {
  const [id, setId] = useState(""), [email, setEmail] = useState(""), [res, setRes] = useState<any>(null), [msg, setMsg] = useState(""), [busy, setBusy] = useState(false);
  async function look(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setMsg(""); setRes(null);
    try {
      const r = await fetch(`/api/orders/${encodeURIComponent(id.trim().toUpperCase())}?email=${encodeURIComponent(email.trim())}`);
      if (r.ok) setRes(await r.json()); else setMsg("We could not find an order with that number and email.");
    } catch { setMsg("We could not reach the server. Please try again."); } finally { setBusy(false); }
  }
  const at = res ? Math.max(0, FLOW.indexOf(res.status === "paid" ? "placed" : res.status)) : 0;
  return (
    <PageChrome>
      
      <div className="cx-search">
      <div className="cx-sq">
      <h1>Where is it?</h1>
      <p className="cx-lede">No account needed. Use the order number from your confirmation.</p>
      </div>
      <div className="cx-sr cx-sr-form cx-sr-stack">
        <form className="cx-form" onSubmit={look}>
          <TextField label="Order number" id="t-id" value={id} onChange={(e) => setId(e.target.value)} placeholder="22N-XXXXXXXX" required />
          <TextField label="Email" id="t-em" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
          <Button type="submit" disabled={busy}>{busy ? "Looking…" : "Track"}</Button>
          {msg && <p className="cx-msg cx-bad" role="alert">{msg}</p>}
        </form>
        {res && (
          <div className="cx-card" aria-live="polite">
            <h3>{LABEL[res.status] ?? res.status}</h3>
            {!["cancelled", "refunded", "awaiting_payment"].includes(res.status) && (
              <ol className="cx-list" style={{ margin: "10px 0" }}>{FLOW.map((f, i) => <li key={f} style={{ opacity: i <= at ? 1 : .4 }}><span>{LABEL[f]}</span><span>{i <= at ? "●" : "○"}</span></li>)}</ol>
            )}
            {res.trackingRef && <p>Tracking: <b>{res.trackingRef}</b></p>}
            <ul className="cx-list">{res.lines.map((l: any, i: number) => <li key={i}><span>{l.name}</span><span>× {l.qty}</span></li>)}</ul>
          </div>
        )}
      </div>
      </div>
    </PageChrome>
  );
}
