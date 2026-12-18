"use client";
import { inrPaise } from "../../../lib/money";
import { useEffect, useState } from "react";
import PageChrome from "../../../site/PageChrome";
import Link from "../../../site/Link";
import { browserSupabase } from "../../../site/supabase-browser";
import "./confirmed.css";

type Saved = { email?: string; orderId: string; totalPaise: number; shippingPaise: number; codFeePaise: number; subtotalPaise?: number; discountPaise?: number; lines: { name: string; qty: number; linePaise: number }[]; to?: { name: string; line1: string; line2?: string; city: string; state: string; pincode: string }; pics?: Record<string, { src: string; contain?: boolean }> };

export default function Confirmed({ id }: { id: string }) {
  const [o, setO] = useState<Saved | null>(null);
  const [status, setStatus] = useState<string>("");
  const [checked, setChecked] = useState(false), [gaveUp, setGaveUp] = useState(false), [unknown, setUnknown] = useState(false);
  const valid = /^22N-[0-9A-F]{8}$/.test(id);
  useEffect(() => {
    if (!o?.email) return;
    let tries = 0, t: ReturnType<typeof setTimeout>;
    const poll = async () => { // the webhook may land a few seconds after the redirect back
      try { const r = await fetch(`/api/orders/${id}?email=${encodeURIComponent(o.email!)}`); if (r.ok) { const d = await r.json(); setStatus(d.status); if (d.status !== "awaiting_payment") { if (d.status !== "cancelled") { try { localStorage.removeItem("22n-cart"); } catch { /* storage blocked */ } } return; } } else if (r.status === 404) { setUnknown(true); return; } } catch { /* retry */ }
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
  const [link, setLink] = useState<"" | "sending" | "sent" | "failed">("");
  async function saveToAccount(email: string) {
    const sb = browserSupabase(); if (!sb) return;
    setLink("sending");
    const { error } = await sb.auth.signInWithOtp({ email, options: { emailRedirectTo: location.origin + "/account" } });
    setLink(error ? "failed" : "sent");
  }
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
        <p className="oc-eyebrow">{cancelled ? "Order cancelled" : waiting ? "Awaiting payment" : "Order confirmed"}</p>
        <h1>{cancelled ? "Nothing was charged." : waiting ? "Confirming your payment" : "Thank you."}</h1>
        <p className="oc-lede">{cancelled ? "Your cart is still saved if you want to try again." : waiting ? "We are waiting for your bank to confirm. This page updates by itself." : <>Your order is placed.{o?.email && <> We will write to {o.email} when it ships.</>}</>}{gaveUp && waiting && <> Still waiting on your bank. <Link to={`/track?id=${id}`} label="Track">Check again</Link>.</>}</p>
        <p className="oc-no">Order <b>{id}</b></p>
        {o && (
          <section className="oc-card" aria-label="Order summary">
            <ul>{o.lines.map((l) => { const pic = o.pics?.[l.name]; return (
              <li key={l.name}>
                <span className={`oc-th${pic?.contain ? " oc-contain" : ""}`}>{pic && <img src={pic.src} alt="" />}</span>
                <span className="oc-nm">{l.name}<small>Quantity {l.qty}</small></span>
                <span className="oc-pr">{inrPaise(l.linePaise)}</span>
              </li>); })}</ul>
            <dl>
              {o.subtotalPaise != null && o.subtotalPaise !== o.totalPaise && <><dt>Subtotal</dt><dd>{inrPaise(o.subtotalPaise)}</dd></>}
              {!!o.discountPaise && <><dt>Saving</dt><dd>-{inrPaise(o.discountPaise)}</dd></>}
              <dt>Shipping</dt><dd>{o.shippingPaise ? inrPaise(o.shippingPaise) : "Free"}</dd>
              {cod && <><dt>Pay on delivery fee</dt><dd>{inrPaise(o.codFeePaise)}</dd></>}
              <dt className="oc-tot">{cod ? "To pay on delivery" : "Total"}</dt><dd className="oc-tot">{inrPaise(o.totalPaise)}</dd>
            </dl>
          </section>)}
        {o?.to && !cancelled && (
          <section className="oc-meta">
            <div><h2>Delivering to</h2><p>{o.to.name}<br />{o.to.line1}{o.to.line2 ? `, ${o.to.line2}` : ""}<br />{o.to.city}, {o.to.state} {o.to.pincode}</p></div>
            <div><h2>Arrives</h2><p>Ships in 2 to 3 days.<br />{cod ? "Pay the courier on delivery." : "Paid online."}</p></div>
          </section>)}
        <div className="oc-actions">
          <Link to="/collections" label="Collections" className="cx-btn">Continue shopping</Link>
          <span>
            <Link to={`/track?id=${id}`} label="Track" className="oc-link">Track this order</Link>
            {o?.email && !waiting && !cancelled && <a className="oc-link" href={`/invoice/${id}?email=${encodeURIComponent(o.email)}`} target="_blank" rel="noreferrer">Invoice</a>}
          </span>
        </div>
        {o?.email && (
          <p className="oc-acct" role="status">
            {link === "sent" ? <>We emailed a link to {o.email}. It opens your orders and sets up your account.</>
              : browserSupabase() ? <>Keep your orders in one place. <button type="button" className="oc-link" disabled={link === "sending"} onClick={() => saveToAccount(o.email!)}>{link === "sending" ? "Sending…" : "Email me a sign-in link"}</button>{link === "failed" && " We could not send it. Please try again."}</>
              : <>Keep your orders in one place. <Link to={`/account?email=${encodeURIComponent(o.email)}`} label="Account" className="oc-link">Sign in with {o.email}</Link></>}
          </p>)}
      </main>
    </PageChrome>
  );
}
