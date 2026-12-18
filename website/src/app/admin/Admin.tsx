"use client";
import { Button, TextField } from "../../ui";
import { inrPaise } from "../../lib/money";
import { useCallback, useEffect, useState } from "react";
import { browserSupabase } from "../../site/supabase-browser";
import "../checkout/checkout.css";

const STATUSES = ["placed", "paid", "packed", "shipped", "delivered", "cancelled", "refunded"];

export default function Admin() {
  const sb = browserSupabase();
  const [token, setToken] = useState<string | null>(null), [email, setEmail] = useState(""), [sent, setSent] = useState(false);
  const [rows, setRows] = useState<any[] | null>(null), [msg, setMsg] = useState("");

  useEffect(() => { sb?.auth.getSession().then(({ data }) => setToken(data.session?.access_token ?? null)); const { data } = sb?.auth.onAuthStateChange((_e, s) => setToken(s?.access_token ?? null)) ?? { data: null }; return () => data?.subscription.unsubscribe(); }, [sb]);
  const load = useCallback(async () => {
    if (!token) return;
    const r = await fetch("/api/admin/orders", { headers: { authorization: `Bearer ${token}` } });
    if (r.ok) { setRows((await r.json()).orders); setMsg(""); } else setMsg("This account is not allowed here.");
  }, [token]);
  useEffect(() => { load(); }, [load]);

  async function patch(id: string, body: object) {
    const r = await fetch("/api/admin/orders", { method: "PATCH", headers: { authorization: `Bearer ${token}`, "content-type": "application/json" }, body: JSON.stringify({ id, ...body }) });
    if (!r.ok) { const e = await r.json().catch(() => ({})); setMsg(e.error === "courier_not_configured" ? "Shadowfax is not set up yet." : e.error === "courier_failed" ? `Shadowfax refused it: ${e.detail ?? "no detail"}` : e.error === "no_shipment" ? "There is no Shadowfax shipment to cancel." : e.error === "not_ready" ? "Only paid or placed orders can be shipped." : "That did not work."); } else setMsg("");
    load();
  }
  if (!sb) return <main className="co"><section className="co-empty"><h1>Admin</h1><p>Supabase is not configured.</p></section></main>;
  if (!token) return (
    <main className="co"><section className="co-empty"><h1>Admin</h1>
      {sent ? <p>Check your email for the sign-in link.</p> : <form onSubmit={async (e) => { e.preventDefault(); await sb.auth.signInWithOtp({ email, options: { emailRedirectTo: location.origin + "/admin" } }); setSent(true); }}>
        <TextField label="Email" id="ad-em" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        <Button type="submit">Send sign-in link</Button></form>}
    </section></main>
  );
  return (
    <main className="co"><header className="co-top"><b>Orders</b><a href="#" className="co-back" onClick={(e) => { e.preventDefault(); sb.auth.signOut(); }}>Sign out</a></header>
      {msg && <p className="co-fail">{msg}</p>}
      <div style={{ overflowX: "auto" }}><table style={{ width: "100%", borderCollapse: "collapse", fontSize: 14 }}>
        <thead><tr style={{ textAlign: "left" }}><th>Order</th><th>When</th><th>Customer</th><th>Items</th><th>Total</th><th>Status</th><th>Tracking</th></tr></thead>
        <tbody>{(rows ?? []).map((o) => (
          <tr key={o.id} style={{ borderTop: "1px solid var(--line)", verticalAlign: "top" }}>
            <td>{o.id}<br /><small>{o.method === "cod" ? "COD" : "Online"}</small></td>
            <td>{new Date(o.createdAt).toLocaleString("en-IN")}</td><td>{o.email}</td>
            <td>{o.lines.map((l: any, i: number) => <div key={i}>{l.name} × {l.qty}</div>)}</td><td>{inrPaise(o.totalPaise)}</td>
            <td><select value={o.status} onChange={(e) => patch(o.id, { status: e.target.value })}>{[...new Set([o.status, ...STATUSES])].map((s) => <option key={s}>{s}</option>)}</select></td>
            <td><input defaultValue={o.trackingRef ?? ""} key={o.trackingRef ?? ""} onBlur={(e) => e.target.value !== (o.trackingRef ?? "") && patch(o.id, { trackingRef: e.target.value })} style={{ width: 140 }} />
              {!o.trackingRef && ["paid", "placed", "packed"].includes(o.status) && <div><button type="button" onClick={() => patch(o.id, { action: "ship" })} style={{ marginTop: 6 }}>Ship with Shadowfax</button></div>}
              {o.trackingRef && ["packed", "shipped"].includes(o.status) && <div><button type="button" onClick={() => { if (window.confirm(`Cancel the Shadowfax shipment ${o.trackingRef}? This cannot be undone.`)) patch(o.id, { action: "cancel_shipment" }); }} style={{ marginTop: 6 }}>Cancel shipment</button></div>}</td>
          </tr>))}</tbody></table></div>
    </main>
  );
}
