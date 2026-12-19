"use client";
import { Fragment, useCallback, useEffect, useState } from "react";
import type { Api } from "./AdminViews";

type Group = { key: string; name: string; option: string; onHand: number | null; people: { email: string; at: string }[]; hidden: boolean };
const day = (d: string) => new Date(d).toLocaleDateString("en-IN", { day: "numeric", month: "short" });

// People who pressed "Tell me when it is back" on a sold-out piece. One button writes to everyone waiting on an option.
export default function Waitlist({ api, say }: { api: Api; say: (t: string, bad?: boolean) => void }) {
  const [groups, setGroups] = useState<Group[] | null>(null), [ready, setReady] = useState(true), [recent, setRecent] = useState<{ detail: string; at: string }[]>([]);
  const [open, setOpen] = useState<string | null>(null), [busy, setBusy] = useState("");
  const load = useCallback(() => { api("/api/admin/waitlist", { cache: "no-store" }).then((r) => { if (r.ok) { setGroups(r.data.groups); setReady(r.data.emailReady); setRecent(r.data.recent ?? []); } else say("Could not load the waiting list.", true); }); }, [api, say]);
  useEffect(load, [load]);
  async function tell(g: Group, email?: string) {
    const stock = g.onHand === 0;
    const who = email ?? `${g.people.length} ${g.people.length === 1 ? "person" : "people"}`;
    if (stock && !window.confirm(`${g.name} is still shown as sold out. Email ${who} anyway?`)) return;
    if (!email && g.people.length > 1 && !window.confirm(`Email ${who} that ${g.name} is back? Each person gets one email and is then taken off the list.`)) return;
    setBusy(g.key + (email ?? ""));
    const r = await api("/api/admin/waitlist", { method: "POST", body: JSON.stringify({ lineKey: g.key, email, force: stock || undefined }) });
    setBusy("");
    if (r.ok) say(r.data.sent ? `Told ${r.data.sent} ${r.data.sent === 1 ? "person" : "people"}.${r.data.failed ? ` ${r.data.failed} could not be reached and stay on the list.` : ""}` : "Nobody was left to tell.", !r.data.sent && !!r.data.failed);
    else say(r.data?.error === "email_not_set_up" ? "Email is not set up yet (Resend key missing), so nothing was sent." : r.status === 429 ? "That is a lot of emails in a short time. Try again in a few minutes." : "Could not send. Nobody was removed from the list.", true);
    load();
  }
  async function drop(g: Group, email: string) {
    if (!window.confirm(`Remove ${email} from the list without emailing?`)) return;
    const r = await api("/api/admin/waitlist", { method: "DELETE", body: JSON.stringify({ lineKey: g.key, email }) });
    say(r.ok ? "Removed." : "Could not remove.", !r.ok); load();
  }
  if (!groups) return <p>Loading…</p>;
  const total = groups.reduce((n, g) => n + g.people.length, 0), ripe = groups.filter((g) => !g.hidden && (g.onHand === null || g.onHand > 0));
  return <div className="grid gap-4">
    <div className="ad-kpis"><div className="ad-kpi"><small>People waiting</small><b>{total}</b></div><div className="ad-kpi"><small>Pieces people want</small><b>{groups.length}</b></div><div className="ad-kpi"><small>Back in stock now</small><b>{ripe.length}</b></div></div>
    {!ready && <p className="ad-panel" role="status">Email is not set up yet, so the button below cannot send. Add the Resend key in Vercel.</p>}
    {ripe.length > 0 && <p className="ad-panel" role="status">{ripe.length === 1 ? `${ripe[0].name}${ripe[0].option ? ` (${ripe[0].option})` : ""} is in stock and ${ripe[0].people.length} ${ripe[0].people.length === 1 ? "person is" : "people are"} still waiting.` : `${ripe.length} pieces are in stock while people still wait for them.`} Press &ldquo;Tell them it&rsquo;s back&rdquo;.</p>}
    <div className="ad-panel">{groups.length === 0 ? <p className="ad-empty">Nobody is waiting. When a piece sells out, shoppers can leave their email on its page and they will show up here.</p>
      : <div className="ad-tablewrap"><table><thead><tr><th>Piece</th><th>In stock</th><th>Waiting</th><th /></tr></thead><tbody>{groups.map((g) => <Fragment key={g.key}>
        <tr><td><b>{g.name}</b>{g.option ? <span className="ad-mute"> · {g.option}</span> : null}{g.hidden && <span className="ad-pill warn" style={{ marginLeft: 6 }}>No longer sold</span>}</td>
          <td>{g.onHand === null ? <span className="ad-mute">Made to order</span> : g.onHand > 0 ? <span className="ad-pill ok">{g.onHand} in stock</span> : <span className="ad-pill warn">Sold out</span>}</td>
          <td>{g.people.length} · since {day(g.people[0].at)}</td>
          <td><div className="ad-tools"><button className="ad-btn sm" onClick={() => setOpen(open === g.key ? null : g.key)} aria-expanded={open === g.key}>{open === g.key ? "Hide emails" : "Show emails"}</button>
            <button className="ad-btn sm pri" disabled={!!busy || !ready || g.hidden} onClick={() => tell(g)}>{busy === g.key ? "Sending…" : "Tell them it’s back"}</button></div></td></tr>
        {open === g.key && <tr><td colSpan={4}><ul style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: 6 }}>{g.people.map((p) => <li key={p.email} className="ad-tools"><span>{p.email}</span><span className="ad-mute">asked {day(p.at)}</span><div style={{ flex: 1 }} />
          <button className="ad-btn sm" disabled={!!busy || !ready || g.hidden} onClick={() => tell(g, p.email)}>Tell this person</button><button className="ad-btn sm bad" onClick={() => drop(g, p.email)} aria-label={`Remove ${p.email}`}>Remove</button></li>)}</ul></td></tr>}</Fragment>)}</tbody></table></div>}</div>
    {recent.length > 0 && <div className="ad-panel"><h3 style={{ marginTop: 0 }}>Recently told</h3><ul style={{ margin: 0, display: "grid", gap: 4 }}>{recent.map((r, i) => <li key={i}>{r.detail} <span className="ad-mute">· {day(r.at)}</span></li>)}</ul></div>}
    <p className="ad-mute" style={{ margin: 0 }}>When you add stock to a sold-out piece in Inventory, everyone waiting on it is emailed automatically. This screen is for sending by hand, or for pieces that were in stock but not announced. People get one email and are then taken off the list.</p>
  </div>;
}
