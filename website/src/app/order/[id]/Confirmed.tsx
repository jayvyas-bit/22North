"use client";
import { inrPaise } from "../../../lib/money";
import { useEffect, useState } from "react";
import PageChrome from "../../../site/PageChrome";
import Link from "../../../site/Link";
import LightWick from "../../../site/LightWick";

type Saved = { email?: string; orderId: string; totalPaise: number; shippingPaise: number; codFeePaise: number; lines: { name: string; qty: number; linePaise: number }[] };

export default function Confirmed({ id }: { id: string }) {
  const [o, setO] = useState<Saved | null>(null);
  const [status, setStatus] = useState<string>("");
  useEffect(() => {
    if (!o?.email) return;
    let tries = 0, t: ReturnType<typeof setTimeout>;
    const poll = async () => { // the webhook may land a few seconds after the redirect back
      try { const r = await fetch(`/api/orders/${id}?email=${encodeURIComponent(o.email!)}`); if (r.ok) { const d = await r.json(); setStatus(d.status); if (d.status !== "awaiting_payment") return; } } catch { /* retry */ }
      if (++tries < 12) t = setTimeout(poll, 2500);
    };
    poll();
    return () => clearTimeout(t);
  }, [o?.email, id]);
  useEffect(() => { try { const s = JSON.parse(sessionStorage.getItem("22n-last-order") || "null"); if (s?.orderId === id) setO(s); } catch { /* storage blocked */ } }, [id]);
  const waiting = status === "awaiting_payment";
  return (
    <PageChrome>
      <div className="cx-ritual"><div className="cx-center">
        <LightWick />
        <h1 style={{ fontSize: "clamp(36px,9cqw,64px)" }}>{waiting ? "Confirming your payment" : "Order placed"}</h1>
        <p className="cx-lede" style={{ margin: "0 0 24px" }}>Thank you. Your order number is <b>{id}</b>. {waiting ? "We are waiting for your bank to confirm. This page updates by itself." : "We will email you when it ships."}</p>
        {o && <ul className="cx-list" style={{ textAlign: "left", marginBottom: 24 }}>{o.lines.map((l) => <li key={l.name}><span>{l.name} × {l.qty}</span><span>{inrPaise(l.linePaise)}</span></li>)}<li style={{ fontWeight: 500 }}><span>Total{o.codFeePaise ? " (pay on delivery)" : ""}</span><span>{inrPaise(o.totalPaise)}</span></li></ul>}
        <div style={{ display: "flex", gap: 12, justifyContent: "flex-start", flexWrap: "wrap" }}>
          <Link to="/collections" label="Collections" className="cx-btn">Continue shopping</Link>
          <Link to="/track" label="Track" className="cx-btn ghost">Track this order</Link>
        </div>
        {o?.email && <p className="cx-msg" style={{ marginTop: 28, textAlign: "left" }}>Want your orders in one place? <Link to="/account" label="Account" className="cx-link">Sign in with {o.email}</Link>. No password, we email you a link.</p>}
      </div></div>
    </PageChrome>
  );
}
