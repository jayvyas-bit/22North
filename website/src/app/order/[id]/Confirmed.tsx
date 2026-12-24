"use client";
import { inrPaise } from "../../../lib/money";
import { useEffect, useState } from "react";
import PageChrome from "../../../site/PageChrome";
import Link from "../../../site/Link";
import { browserSupabase } from "../../../site/supabase-browser";
import { openAuth } from "../../../site/auth";
import Receipt from "./Receipt";
import "./confirmed.css";

type Saved = { email?: string; orderId: string; totalPaise: number; shippingPaise: number; codFeePaise: number; subtotalPaise?: number; discountPaise?: number; lines: { name: string; qty: number; linePaise: number }[]; to?: { name: string; line1: string; line2?: string; city: string; state: string; pincode: string }; pics?: Record<string, { src: string; contain?: boolean }> };

export default function Confirmed({ id }: { id: string }) {
  const [o, setO] = useState<Saved | null>(null);
  const [status, setStatus] = useState<string>("");
  const [placed, setPlaced] = useState("");
  useEffect(() => { setPlaced(new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric" }).format(new Date())); }, []);
  const [checked, setChecked] = useState(false), [gaveUp, setGaveUp] = useState(false), [unknown, setUnknown] = useState(false);
  const valid = /^22N-[0-9A-F]{8}$/.test(id);
  useEffect(() => {
    if (!o?.email) return;
    let tries = 0, t: ReturnType<typeof setTimeout>;
    const poll = async () => { // the webhook may land a few seconds after the redirect back
      try { const r = await fetch(`/api/orders/${id}`, { headers: { "x-order-email": o.email! } }); if (r.ok) { const d = await r.json(); setStatus(d.status); if (d.status !== "awaiting_payment") { if (d.status !== "cancelled") { try { localStorage.removeItem("22n-cart"); window.dispatchEvent(new StorageEvent("storage", { key: "22n-cart", newValue: null })); } catch { /* storage blocked */ } } return; } } else if (r.status === 404) { setUnknown(true); return; } } catch { /* retry */ }
      if (++tries < 12) t = setTimeout(poll, 2500); else setGaveUp(true);
    };
    poll();
    return () => clearTimeout(t);
  }, [o?.email, id]);
  useEffect(() => { try { const s = JSON.parse(sessionStorage.getItem("22n-last-order") || "null"); if (s?.orderId === id) setO(s); } catch { /* storage blocked */ } setChecked(true); }, [id]);
  // Arriving from checkout, the confirmation opens as a soft circle growing from the pay button.
  useEffect(() => {
    let o: string | null = null;
    try { o = sessionStorage.getItem("22n-pay-origin"); sessionStorage.removeItem("22n-pay-origin"); } catch { /* storage blocked */ }
    const root = document.querySelector<HTMLElement>(".cx");
    if (!o || !root || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const [x, y] = o.split(",");
    root.style.setProperty("--cx0", `${x}px`); root.style.setProperty("--cy0", `${y}px`);
    root.classList.add("cx-reveal");
    const done = () => root.classList.remove("cx-reveal");
    root.addEventListener("animationend", done, { once: true });
    return () => { root.removeEventListener("animationend", done); root.classList.remove("cx-reveal"); };
  }, []);
  const waiting = status === "awaiting_payment";
  // Back from Razorpay on another tab or device: there is no saved cart, but Razorpay's redirect says it was paid. Thank them without claiming more.
  const paidRedirect = checked && !o && valid && !unknown && typeof location !== "undefined" && new URLSearchParams(location.search).get("razorpay_payment_link_status") === "paid";
  if (paidRedirect) {
    return (
      <PageChrome>
        <div className="cx-search"><div className="cx-sq">
          <h1>Thank you.</h1>
          <p className="cx-lede">Your payment went through. Your order number is <b>{id}</b>. A confirmation is on its way to your email, and we will write again when it ships.</p>
        </div>
        <div className="cx-sr cx-sr-form"><div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
          <Link to="/collections" label="Collections" className="cx-btn">Continue shopping</Link>
          <Link to={`/track?id=${id}`} label="Track" className="cx-btn ghost">Track this order</Link>
        </div></div></div>
      </PageChrome>
    );
  }
  if (!valid || unknown || (checked && !o)) {
    // Opened from a link, another device or a bad address: never claim an order we cannot see.
    return (
      <PageChrome>
        <div className="cx-search"><div className="cx-sq">
          <h1>{!valid || unknown ? "We cannot find that order" : "Looking for an order?"}</h1>
          <p className="cx-lede">{!valid || unknown ? "Check the number in your confirmation email, or track it with the email you used." : "Use your order number and email to see where it is."}</p>
        </div>
        <div className="cx-sr cx-sr-form"><div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
          <Link to={valid ? `/track?id=${id}` : "/track"} label="Track" className="cx-btn">Track an order</Link>
          <Link to="/collections" label="Collections" className="cx-btn ghost">Continue shopping</Link>
        </div></div></div>
      </PageChrome>
    );
  }
  const cancelled = status === "cancelled";
  const cod = !!o?.codFeePaise;
  return (
    <PageChrome>
      <main className="oc">
        {!waiting && !cancelled && <span className="oc-tick" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M6 12.5l4 4 8-9" /></svg></span>}
        <p className="oc-eyebrow">{cancelled ? "Order cancelled" : waiting ? "Awaiting payment" : "Order confirmed"}</p>
        <h1>{cancelled ? "Nothing was charged." : waiting ? "Confirming your payment" : "Thank you."}</h1>
        <p className="oc-lede">{cancelled ? "Your bag is still saved if you want to try again." : waiting ? "Your bank is confirming the payment. This page updates by itself, so you can keep it open. Please do not pay again." : <>{cod ? `Your order is placed. Please keep ${inrPaise(o!.totalPaise)} ready for delivery.` : "Your order is placed and paid."}{o?.email && <> We will write to {o.email} when it ships.</>}</>}</p>
        {!cancelled && <p className="oc-ref">Order <b>{id}</b>{o && !waiting && <> · {inrPaise(o.totalPaise)}</>}</p>}
        {waiting && <div className="oc-wait" role="status" aria-live="polite">
          <svg className="oc-candle" viewBox="0 0 80 120" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
            <path className="oc-smoke" d="M40 30c-5-6 5-10 0-17" />
            <path className="oc-flame" d="M40 56c-7-8-7-14 0-24 7 10 7 16 0 24z" />
            <path d="M40 58v6" />
            <rect x="26" y="64" width="28" height="44" rx="2" />
            <path d="M14 108h52" />
          </svg>
          {gaveUp
            ? <p>This is taking longer than usual. If money left your account, the order will confirm on its own and we will email you. <Link to={`/track?id=${id}`} label="Track" className="oc-link">Check order status</Link></p>
            : <p>Waiting for confirmation</p>}
        </div>}
        {o && !waiting && !(status && !cancelled) && (
          <section className="oc-slip" aria-label="Receipt">
            <header><span>22° North</span><span>{placed}</span></header>
            <p className="oc-no">Order <b>{id}</b></p>
            <ul>{o.lines.map((l) => (
              <li key={l.name}>{o.pics?.[l.name] && <span className={`oc-th${o.pics[l.name].contain ? " oc-contain" : ""}`}><img src={o.pics[l.name].src} alt="" /></span>}<span className="oc-nm">{l.name}{l.qty > 1 ? ` × ${l.qty}` : ""}</span><i /><span>{inrPaise(l.linePaise)}</span></li>))}</ul>
            <dl>
              {o.subtotalPaise != null && <><dt>Subtotal</dt><dd>{inrPaise(o.subtotalPaise)}</dd></>}
              {!!o.discountPaise && <><dt>Saving</dt><dd>-{inrPaise(o.discountPaise)}</dd></>}
              <dt>Shipping</dt><dd>{o.shippingPaise ? inrPaise(o.shippingPaise) : "Free"}</dd>
              {cod && <><dt>Cash on delivery fee</dt><dd>{inrPaise(o.codFeePaise)}</dd></>}
            </dl>
            <p className="oc-tot"><span>{cod ? "To pay in cash" : waiting ? "Order total" : "Total paid"}</span><b>{inrPaise(o.totalPaise)}</b></p>
            {o.to && !cancelled && (
              <p className="oc-to"><b>Delivering to</b><br />{o.to.name}<br />{o.to.line1}{o.to.line2 ? `, ${o.to.line2}` : ""}<br />{o.to.city}, {o.to.state} {o.to.pincode}<br />Dispatched in 2 to 3 working days</p>)}
          </section>)}
        <div className="oc-actions">
          <span>
            <Link to={`/track?id=${id}`} label="Track" className="oc-link">Track this order</Link>
            {o?.email && !waiting && !cancelled && <a className="oc-link" href={`/invoice/${id}`} onClick={() => { try { localStorage.setItem("22n-inv", JSON.stringify({ id, email: o.email, t: Date.now() })); } catch { /* falls back to the link in the email */ } }} target="_blank" rel="noreferrer">Invoice</a>}
          </span>
        </div>
        {!cancelled && !waiting && (
          <p className="oc-acct">Need to change or cancel? Write to <a href={`mailto:hello@22north.in?subject=${encodeURIComponent(`Change or cancel order ${id}`)}`}>hello@22north.in</a> with your order number before it ships.</p>)}
        {o?.email && (
          <p className="oc-acct">
            Keep your orders, addresses and wishlist in one place.{" "}
            {browserSupabase()
              ? <button type="button" className="oc-link" onClick={() => openAuth("link", "/account", { email: o.email, name: o.to?.name })}>Save my details, no password</button>
              : <Link to={`/account?email=${encodeURIComponent(o.email)}`} label="Account" className="oc-link">Sign in with {o.email}</Link>}
          </p>)}
        {o && status && !waiting && !cancelled && <Receipt o={o} placed={placed} />}
      </main>
    </PageChrome>
  );
}
