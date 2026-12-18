"use client";
import { inrPaise } from "../../../lib/money";
import { useEffect, useState } from "react";
import PageChrome from "../../../site/PageChrome";
import Link from "../../../site/Link";
import { browserSupabase } from "../../../site/supabase-browser";

type Saved = { email?: string; orderId: string; totalPaise: number; shippingPaise: number; codFeePaise: number; lines: { name: string; qty: number; linePaise: number }[] };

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
  return (
    <PageChrome>
      <div className="cx-search"><div className="cx-sq">
        <h1>{waiting ? "Confirming your payment" : "Order placed"}</h1>
        <p className="cx-lede">{status === "cancelled" ? "This order was cancelled and nothing was charged. Your cart is still saved if you want to try again." : <>Thank you. Your order number is <b>{id}</b>. {waiting ? "We are waiting for your bank to confirm. This page updates by itself." : "We will email you when it ships."}</>}{gaveUp && waiting && <> Still waiting on your bank. <Link to={`/track?id=${id}`} label="Track">Check again</Link>.</>}</p>
      </div>
      <div className="cx-sr cx-sr-form cx-placed">
        {o && <ul className="cx-list" style={{ textAlign: "left", marginBottom: 24 }}>{o.lines.map((l) => <li key={l.name}><span>{l.name} × {l.qty}</span><span>{inrPaise(l.linePaise)}</span></li>)}<li style={{ fontWeight: 500 }}><span>Total{o.codFeePaise ? " (pay on delivery)" : ""}</span><span>{inrPaise(o.totalPaise)}</span></li></ul>}
        <div style={{ display: "flex", gap: 12, justifyContent: "flex-start", flexWrap: "wrap" }}>
          <Link to="/collections" label="Collections" className="cx-btn">Continue shopping</Link>
          <Link to="/track" label="Track" className="cx-btn ghost">Track this order</Link>
          {o?.email && !waiting && status !== "cancelled" && <a className="cx-btn ghost" href={`/invoice/${id}?email=${encodeURIComponent(o.email)}`} target="_blank" rel="noreferrer">Invoice</a>}
        </div>
        {o?.email && (
          <p className="cx-msg" style={{ marginTop: 28, textAlign: "left" }} role="status">
            {link === "sent" ? <>We emailed a link to {o.email}. It opens your orders and sets up your account.</>
              : browserSupabase() ? <>Want your orders in one place? <button type="button" className="cx-link" disabled={link === "sending"} onClick={() => saveToAccount(o.email!)} style={{ all: "unset", cursor: "pointer", textDecoration: "underline" }}>{link === "sending" ? "Sending…" : `Email a link to ${o.email}`}</button>. No password.{link === "failed" && " We could not send it. Please try again."}</>
              : <>Want your orders in one place? <Link to={`/account?email=${encodeURIComponent(o.email)}`} label="Account" className="cx-link">Sign in with {o.email}</Link>. No password, we email you a link.</>}
          </p>)}
      </div></div>
    </PageChrome>
  );
}
