"use client";
import { Button, TextField } from "../../ui";
import { useEffect, useState } from "react";
import PageChrome from "../../site/PageChrome";
import TrackJourney from "../../site/TrackJourney";

const LABEL: Record<string, string> = { awaiting_payment: "Waiting for payment", placed: "Order placed", paid: "Paid", packed: "Packed", shipped: "Shipped", delivered: "Delivered", cancelled: "Cancelled", refunded: "Refunded" };
const FLOW = ["placed", "packed", "shipped", "delivered"];

export default function Track() {
  const [id, setId] = useState(""), [email, setEmail] = useState(""), [res, setRes] = useState<any>(null), [msg, setMsg] = useState(""), [busy, setBusy] = useState(false);
  useEffect(() => { const q = new URLSearchParams(location.search).get("id"); if (q && /^22N-[0-9A-F]{8}$/i.test(q)) setId(q.toUpperCase()); }, []);
  async function look(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setMsg(""); setRes(null);
    try {
      const r = await fetch(`/api/orders/${encodeURIComponent(id.trim().toUpperCase())}`, { headers: { "x-order-email": email.trim() } });
      if (r.ok) setRes(await r.json()); else setMsg(r.status === 429 ? "Too many tries. Please wait a few minutes and try again." : "We could not find an order with that number and email.");
    } catch { setMsg("We could not reach the server. Please try again."); } finally { setBusy(false); }
  }
  const at = res ? Math.max(0, FLOW.indexOf(res.status === "paid" ? "placed" : res.status)) : 0;
  return (
    <PageChrome>
      
      <div className="cx-search" style={{ minHeight: "62svh" }}>
      <div className="cx-sq">
      <h1>Where is it?</h1>
      <p className="cx-lede">No account needed. Use the order number from your confirmation.</p>
      </div>
      <div className="cx-sr cx-sr-form cx-sr-stack">
        <form className="cx-form" onSubmit={look}>
          <TextField label="Order number" id="t-id" value={id} onChange={(e) => { setId(e.target.value); setMsg(""); }} placeholder="22N-XXXXXXXX" required />
          <TextField label="Email" id="t-em" type="email" value={email} onChange={(e) => { setEmail(e.target.value); setMsg(""); }} required />
          <Button type="submit" disabled={busy}>{busy ? "Looking…" : "Track"}</Button>
          {msg && <p className="cx-msg cx-bad" role="alert">{msg}</p>}
        </form>
        {res && (
          <div className="cx-trk" aria-live="polite">
            {["cancelled", "refunded", "awaiting_payment"].includes(res.status)
              ? <h3>{LABEL[res.status] ?? res.status}</h3>
              : <TrackJourney key={res.status} at={at} tracking={res.trackingRef} courier={res.courier} />}
            {res.status === "shipped" && res.deliveryIssue === "ndr" && <p className="cx-note cx-note-bad" role="status">The courier could not deliver {res.ndrAttempts > 1 ? `on ${res.ndrAttempts} attempts` : "on the first attempt"}. They will usually try again the next working day, so please keep your phone on. If you were not reachable or want a different time, write to <a href={`mailto:hello@22north.in?subject=${encodeURIComponent(`Delivery attempt for order ${id}`)}`}>hello@22north.in</a> and we will arrange it with them.</p>}
            {res.deliveryIssue === "rto_initiated" && <p className="cx-note cx-note-bad" role="status">The courier could not deliver this parcel and is sending it back to us. Write to <a href={`mailto:hello@22north.in?subject=${encodeURIComponent(`Returned parcel for order ${id}`)}`}>hello@22north.in</a> and we will send it again or refund you, whichever you prefer.</p>}
            {res.deliveryIssue === "rto_delivered" && <p className="cx-note cx-note-bad" role="status">This parcel has come back to us undelivered. Write to <a href={`mailto:hello@22north.in?subject=${encodeURIComponent(`Returned parcel for order ${id}`)}`}>hello@22north.in</a> and we will send it again or refund you, whichever you prefer.</p>}
            {res.status === "cancelled" && <p className="cx-note" role="status">This order was cancelled, so nothing will be shipped. {res.method === "cod" ? "You were not charged." : "If any money left your account, it returns to you the way you paid, usually within 5 to 7 working days."} If this was a surprise, write to <a href={`mailto:hello@22north.in?subject=${encodeURIComponent(`Cancelled order ${id}`)}`}>hello@22north.in</a> and a real person will help. <a href="/collections">Return to the collection</a>.</p>}
            {res.status === "refunded" && <p className="cx-note" role="status">Your refund was sent the way you paid. Banks can take 5 to 7 working days to show it. If it has not arrived after that, write to <a href={`mailto:hello@22north.in?subject=${encodeURIComponent(`Refund for order ${id}`)}`}>hello@22north.in</a> with this order number.</p>}
            {res.status === "awaiting_payment" &&<p className="cx-note">We have not received your payment yet. If money left your account, write to <a href={`mailto:hello@22north.in?subject=${encodeURIComponent(`Payment for order ${id}`)}`}>hello@22north.in</a> with this order number and we will sort it out.</p>}
            {(["placed", "paid", "packed"].includes(res.status) || ["paid", "packed", "shipped", "delivered", "placed"].includes(res.status)) && <p className="cx-note cx-aside">
              {["placed", "paid", "packed"].includes(res.status) && <span>Need to change or cancel? <a href={`mailto:hello@22north.in?subject=${encodeURIComponent(`Change or cancel order ${id}`)}`}>Write to us</a> before it ships.</span>}
              {["placed", "paid", "packed"].includes(res.status) && <span aria-hidden="true"> · </span>}
              <a href={`/invoice/${res.id}`} onClick={() => { try { localStorage.setItem("22n-inv", JSON.stringify({ id: res.id, email: email.trim(), t: Date.now() })); } catch { /* none */ } }} target="_blank" rel="noopener noreferrer">View or print your invoice</a>
            </p>}
            
            <ul className="cx-trk-items">{(res.lines ?? []).map((l: any, i: number) => <li key={i}><span>{l.name}</span><span>× {l.qty}</span></li>)}</ul>
          </div>
        )}
      </div>
      </div>
    </PageChrome>
  );
}
