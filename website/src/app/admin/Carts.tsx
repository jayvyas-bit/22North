"use client";
import { useCallback, useEffect, useState } from "react";
import { inrPaise } from "../../lib/money";
import type { Api } from "./AdminViews";

type Cart = { email: string; savedAt: string; remindedAt: string | null; lines: { name: string; qty: number; paise: number }[]; valuePaise: number; recovered: boolean; orderId: string | null; recoveredPaise: number; optedOut: boolean; canRemind: boolean };
type Totals = { saved: number; reminded: number; recovered: number; recoveredPaise: number; atRiskPaise: number };
const age = (d: string) => { const m = Math.max(1, Math.round((Date.now() - new Date(d).getTime()) / 60000)); return m < 60 ? `${m} min` : m < 1440 ? `${Math.round(m / 60)} h` : `${Math.round(m / 1440)} d`; };
const ERR: Record<string, string> = { already_reminded: "They were already reminded.", opted_out: "They asked not to be emailed, so nothing was sent.", already_ordered: "They have ordered since, so no reminder is needed.", unavailable_items: "Something in that bag is sold out or gone, so no reminder was sent.", gone: "That cart has expired.", email_not_set_up: "Email is not set up yet (Resend key missing).", send_failed: "The email could not be sent. Try again." };

// Checkouts where someone typed an email and left, and whether they came back.
export default function Carts({ api, say }: { api: Api; say: (t: string, bad?: boolean) => void }) {
  const [d, setD] = useState<{ carts: Cart[]; totals: Totals; history: boolean; emailReady: boolean } | null>(null), [busy, setBusy] = useState(""), [show, setShow] = useState<"all" | "open" | "won">("all");
  const load = useCallback(() => { api("/api/admin/carts", { cache: "no-store" }).then((r) => r.ok ? setD(r.data) : say("Could not load carts.", true)); }, [api, say]);
  useEffect(load, [load]);
  async function remind(c: Cart) {
    if (!window.confirm(`Send ${c.email} one reminder email about their bag? They can only be reminded once.`)) return;
    setBusy(c.email);
    const r = await api("/api/admin/carts", { method: "POST", body: JSON.stringify({ email: c.email }) });
    setBusy("");
    say(r.ok ? "Reminder sent." : r.status === 429 ? "That is a lot of reminders in a short time. Try again soon." : ERR[r.data?.error] ?? "Could not send.", !r.ok);
    load();
  }
  if (!d) return <p>Loading…</p>;
  const t = d.totals, rows = d.carts.filter((c) => show === "all" || (show === "won") === c.recovered);
  return <div className="grid gap-4">
    <div className="ad-kpis"><div className="ad-kpi"><small>Carts saved</small><b>{t.saved}</b></div><div className="ad-kpi"><small>Reminded</small><b>{t.reminded}</b></div><div className="ad-kpi"><small>Came back and ordered</small><b>{t.recovered}</b></div><div className="ad-kpi"><small>Recovered sales</small><b>{inrPaise(t.recoveredPaise)}</b></div><div className="ad-kpi"><small>Still waiting, worth</small><b>{inrPaise(t.atRiskPaise)}</b></div></div>
    {!d.history && <p className="ad-panel" role="status">Only carts from the last few days are shown. Run the 0021 update in Supabase to keep a longer record and see who came back.</p>}
    {!d.emailReady && <p className="ad-panel" role="status">Email is not set up yet, so reminders cannot be sent.</p>}
    <div className="ad-panel">
      <div className="ad-tools" style={{ marginBottom: 8 }}>{(["all", "open", "won"] as const).map((k) => <button key={k} className={`ad-btn sm${show === k ? " pri" : ""}`} aria-pressed={show === k} onClick={() => setShow(k)}>{k === "all" ? "All" : k === "open" ? "Not recovered" : "Recovered"}</button>)}<span className="ad-mute">Last 30 days. People are asked for an email at checkout; we remind them once, only if they have not unsubscribed.</span></div>
      {rows.length === 0 ? <p className="ad-empty">Nothing here yet.</p> : <div className="ad-tablewrap"><table><thead><tr><th>Email</th><th>In the bag</th><th className="num">Worth</th><th>Left</th><th>Reminder</th><th>Result</th><th /></tr></thead><tbody>{rows.map((c) => <tr key={c.email}>
        <td>{c.email}</td><td>{c.lines.map((l) => `${l.name}${l.qty > 1 ? ` × ${l.qty}` : ""}`).join(", ")}</td><td className="num">{inrPaise(c.valuePaise)}</td><td>{age(c.savedAt)} ago</td>
        <td>{c.optedOut ? <span className="ad-pill">Unsubscribed</span> : c.remindedAt ? `Sent ${age(c.remindedAt)} ago` : <span className="ad-mute">Not yet</span>}</td>
        <td>{c.recovered ? <span className="ad-pill ok">Ordered {inrPaise(c.recoveredPaise)}</span> : <span className="ad-pill warn">Not yet</span>}</td>
        <td>{c.canRemind && <button className="ad-btn sm pri" disabled={!!busy || !d.emailReady} onClick={() => remind(c)}>{busy === c.email ? "Sending…" : "Send reminder now"}</button>}</td></tr>)}</tbody></table></div>}
    </div>
  </div>;
}
