"use client";
import { useCallback, useEffect, useState } from "react";
import { BellRing, ChevronDown, ChevronUp, Hourglass } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Api } from "./AdminViews";
import { ConfirmButton, DataTable, EmptyState, InlineStatus, SkeletonRows, SkeletonStats, StatCard, StatusPill, useConfirm, type Col } from "./ui";

type Group = { key: string; name: string; option: string; onHand: number | null; people: { email: string; at: string }[]; hidden: boolean };
const day = (d: string) => new Date(d).toLocaleDateString("en-IN", { day: "numeric", month: "short" });
const people = (n: number) => `${n} ${n === 1 ? "person" : "people"}`;

// People who pressed "Tell me when it is back" on a sold-out piece. One button writes to everyone waiting on an option.
export default function Waitlist({ api, say }: { api: Api; say: (t: string, bad?: boolean) => void }) {
  const [groups, setGroups] = useState<Group[] | null>(null), [ready, setReady] = useState(true), [recent, setRecent] = useState<{ detail: string; at: string }[]>([]), [failed, setFailed] = useState(false);
  const [open, setOpen] = useState<string | null>(null), [busy, setBusy] = useState("");
  const ask = useConfirm();
  const load = useCallback(() => api("/api/admin/waitlist", { cache: "no-store" }).then((r) => { if (r.ok) { setGroups(r.data.groups); setReady(r.data.emailReady); setRecent(r.data.recent ?? []); setFailed(false); } else { setFailed(true); say("Could not load the waiting list.", true); } }), [api, say]);
  useEffect(() => { load(); }, [load]);
  async function tell(g: Group, email?: string) {
    const stock = g.onHand === 0;
    const who = email ?? people(g.people.length);
    if (stock && !ask(`${g.name} is still shown as sold out. Email ${who} anyway?`)) return;
    if (!email && g.people.length > 1 && !ask(`Email ${who} that ${g.name} is back? Each person gets one email and is then taken off the list.`)) return;
    setBusy(g.key + (email ?? ""));
    const r = await api("/api/admin/waitlist", { method: "POST", body: JSON.stringify({ lineKey: g.key, email, force: stock || undefined }) });
    setBusy("");
    if (r.ok) say(r.data.sent ? `Told ${people(r.data.sent)}.${r.data.failed ? ` ${r.data.failed} could not be reached and stay on the list.` : ""}` : "Nobody was left to tell.", !r.data.sent && !!r.data.failed);
    else say(r.data?.error === "email_not_set_up" ? "Email is not set up yet (Resend key missing), so nothing was sent." : r.status === 429 ? "That is a lot of emails in a short time. Try again in a few minutes." : "Could not send. Nobody was removed from the list.", true);
    load();
  }
  async function drop(g: Group, email: string) {
    const r = await api("/api/admin/waitlist", { method: "DELETE", body: JSON.stringify({ lineKey: g.key, email }) });
    say(r.ok ? `${email} removed.` : "Could not remove. Try again.", !r.ok); load();
  }
  if (!groups) return failed ? <EmptyState icon={Hourglass} title="The waiting list did not load" hint="Check your connection, then try again." action={<Button onClick={() => { setFailed(false); load(); }}>Try again</Button>} />
    : <div aria-busy="true" aria-label="Loading the waiting list"><SkeletonStats n={3} /><div className="adx-skgap" /><SkeletonRows rows={4} cols={4} /></div>;
  const total = groups.reduce((n, g) => n + g.people.length, 0), ripe = groups.filter((g) => !g.hidden && (g.onHand === null || g.onHand > 0));
  const cols: Col<Group>[] = [
    { key: "n", header: "Piece", primary: true, render: (g) => <span className="adp-prodtext"><b>{g.name}</b><small>{g.option || "Standard"}{g.hidden && " · No longer sold"}</small></span> },
    { key: "s", header: "In stock", render: (g) => (g.onHand === null ? <StatusPill tone="neutral">Made to order</StatusPill> : g.onHand > 0 ? <StatusPill tone="ok">{g.onHand} in stock</StatusPill> : <StatusPill tone="warn">Sold out</StatusPill>) },
    { key: "w", header: "Waiting", render: (g) => <span>{people(g.people.length)} <small className="adx-note">since {day(g.people[0].at)}</small></span> },
    { key: "a", header: <span className="sr-only">Actions</span>, actions: true, render: (g) => <span className="adp-acts">
      <Button type="button" variant="outline" size="sm" aria-expanded={open === g.key} onClick={() => setOpen(open === g.key ? null : g.key)}>{open === g.key ? <ChevronUp size={15} /> : <ChevronDown size={15} />}{open === g.key ? "Hide emails" : "Show emails"}</Button>
      <Button type="button" size="sm" disabled={!!busy || !ready || g.hidden} onClick={() => tell(g)}>{busy === g.key ? "Sending..." : "Tell them it is back"}</Button></span> },
  ];
  return <div className="adp-list">
    <div className="adx-stats"><StatCard label="People waiting" value={total} /><StatCard label="Pieces people want" value={groups.length} /><StatCard label="Back in stock now" value={ripe.length} hint={ripe.length ? "Ready to tell" : undefined} /></div>
    <div className="adx-skgap" />
    {!ready && <InlineStatus tone="warn" detail="Add the Resend key in Vercel, then the Tell buttons will work.">Email is not set up yet, so nothing can be sent</InlineStatus>}
    {ripe.length > 0 && <InlineStatus tone="info" detail="Press Tell them it is back on the row.">{ripe.length === 1 ? `${ripe[0].name}${ripe[0].option ? ` (${ripe[0].option})` : ""} is in stock and ${people(ripe[0].people.length)} ${ripe[0].people.length === 1 ? "is" : "are"} still waiting` : `${ripe.length} pieces are in stock while people still wait for them`}</InlineStatus>}
    {groups.length === 0 ? <EmptyState icon={BellRing} title="Nobody is waiting" hint="When a piece sells out, shoppers can leave their email on its page. They will show up here, and are emailed when you restock." />
      : <><DataTable<Group> mobileCards rows={groups} rowKey={(g) => g.key} columns={cols} />
        {groups.filter((g) => open === g.key).map((g) => <section key={g.key} className="adx-block adp-emails" aria-label={`People waiting for ${g.name}`}>
          <h3>{g.name}{g.option ? `, ${g.option}` : ""}</h3>
          <ul>{g.people.map((p) => <li key={p.email}><span className="adp-email">{p.email}<small className="adx-note"> asked {day(p.at)}</small></span>
            <span className="adp-acts"><Button type="button" variant="outline" size="sm" disabled={!!busy || !ready || g.hidden} onClick={() => tell(g, p.email)}>Tell this person</Button>
              <ConfirmButton size="sm" danger message={`Remove ${p.email} from the list without emailing?`} onConfirm={() => drop(g, p.email)}>Remove</ConfirmButton></span></li>)}</ul></section>)}</>}
    {recent.length > 0 && <section className="adx-block adp-recent"><h3>Recently told</h3><ul>{recent.map((r, i) => <li key={i}>{r.detail} <small className="adx-note">{day(r.at)}</small></li>)}</ul></section>}
    <p className="adx-note">When you add stock to a sold-out piece in Stock, everyone waiting on it is emailed automatically. This screen is for sending by hand, or for pieces that were in stock but not announced. People get one email and are then taken off the list.</p>
  </div>;
}
