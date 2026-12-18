"use client";
import { Button, TextField } from "../../ui";
import { inrPaise } from "../../lib/money";
import { useCallback, useEffect, useState } from "react";
import PageChrome from "../../site/PageChrome";
import Link from "../../site/Link";
import { browserSupabase } from "../../site/supabase-browser";

const LABEL: Record<string, string> = { awaiting_payment: "Waiting for payment", placed: "Placed", paid: "Paid", packed: "Packed", shipped: "Shipped", delivered: "Delivered", cancelled: "Cancelled", refunded: "Refunded" };

// Optional. Checkout never needs an account; this only gathers past orders under one email.
export default function Account() {
  const sb = browserSupabase();
  const [token, setToken] = useState<string | null>(null), [ready, setReady] = useState(false);
  const [email, setEmail] = useState(() => (typeof window === "undefined" ? "" : new URLSearchParams(location.search).get("email") ?? "")), [sent, setSent] = useState(false), [err, setErr] = useState("");
  const [rows, setRows] = useState<any[] | null>(null);
  useEffect(() => {
    sb?.auth.getSession().then(({ data }) => { setToken(data.session?.access_token ?? null); setReady(true); });
    const { data } = sb?.auth.onAuthStateChange((_e, s) => setToken(s?.access_token ?? null)) ?? { data: null };
    if (!sb) setReady(true);
    return () => data?.subscription.unsubscribe();
  }, [sb]);
  const load = useCallback(async () => {
    if (!token) return;
    const r = await fetch("/api/account/orders", { headers: { authorization: `Bearer ${token}` } });
    if (r.ok) setRows((await r.json()).orders); else setErr("We could not load your orders.");
  }, [token]);
  useEffect(() => { load(); }, [load]);
  async function send(e: React.FormEvent) {
    e.preventDefault(); setErr("");
    const { error } = await sb!.auth.signInWithOtp({ email, options: { emailRedirectTo: location.origin + "/account" } });
    if (error) setErr("We could not send the link. Please try again."); else setSent(true);
  }
  if (ready && sb && !token) {
    return (
      <PageChrome>
        <div className="cx-search">
          <div className="cx-sq">
            <h1>Sign in.</h1>
            <p className="cx-lede">Sign in or create an account with just your email. We send a link, so there is no password to remember. You never need an account to buy.</p>
          </div>
          <div className="cx-sr cx-sr-form">
            {sent ? <p className="cx-msg" role="status">Check your inbox. The link opens your orders, and sets up your account the first time.</p> : (
              <form className="cx-form" onSubmit={send}>
                <TextField label="Email" id="a-em" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
                <Button type="submit">Continue with email</Button>
                {err && <p className="cx-msg" role="alert">{err}</p>}
              </form>)}
          </div>
        </div>
      </PageChrome>
    );
  }
  return (
    <PageChrome>
      
      <h1>Your orders.</h1>
      {!ready ? null : !sb ? <p className="cx-lede">Sign-in is not switched on yet. You can still <Link to="/track" label="Track" className="cx-link">track an order</Link> with its number and email.</p>
        : !token ? (
          <>
            <p className="cx-lede">Sign in or create an account with just your email. We send a link, so there is no password to remember. You never need an account to buy.</p>
            {sent ? <p className="cx-msg" role="status">Check your inbox. The link opens your orders, and sets up your account the first time.</p> : (
              <form className="cx-form" onSubmit={send}>
                <TextField label="Email" id="a-em" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
                <Button type="submit">Continue with email</Button>
              </form>)}
          </>
        ) : (
          <>
            <div style={{ marginBottom: 24 }}><Button variant="ghost" onClick={() => sb.auth.signOut()}>Sign out</Button></div>
            {rows === null ? <p className="cx-lede">Loading…</p> : rows.length === 0 ? <p className="cx-lede">No orders under this email yet.</p> : (
              <div className="cx-grid">{rows.map((o) => (
                <div className="cx-card" key={o.id}><h3>{o.id}</h3><p>{LABEL[o.status] ?? o.status}, {inrPaise(o.totalPaise)}<br />{new Date(o.createdAt).toLocaleDateString("en-IN")}</p>
                  <ul className="cx-list">{o.lines.map((l: any, i: number) => <li key={i}><span>{l.name}</span><span>× {l.qty}</span></li>)}</ul>
                  {o.trackingRef && <p>Tracking: <b>{o.trackingRef}</b></p>}</div>))}</div>
            )}
          </>
        )}
      {err && <p className="cx-msg cx-bad" role="alert" style={{ marginTop: 16 }}>{err}</p>}
    </PageChrome>
  );
}
