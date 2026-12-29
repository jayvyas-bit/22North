"use client";
import { useEffect, useMemo, useState } from "react";
import { CheckCheck, Inbox, Mail, RotateCcw, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { plainError } from "./plain";
import { REPLIES, fillReply } from "./reply-templates";
import type { Api } from "./AdminViews";
import { ConfirmButton, EmptyState, FilterBar, SidePanel, SkeletonRows, StatusPill } from "./ui";

type Say = (t: string, bad?: boolean) => void;
type Msg = { id: number; name: string; email: string; message: string; handled: boolean; createdAt: string; topic?: string | null };
const ref = (id: number) => `T-${String(id).padStart(4, "0")}`;
const when = (d: string) => new Date(d).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
/** Today shows the time, this year shows the date, older shows the year too, so a long list scans quickly. */
const stamp = (d: string) => { const t = new Date(d), n = new Date(); return t.toDateString() === n.toDateString() ? t.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" }) : t.toLocaleDateString("en-IN", { day: "numeric", month: "short", ...(t.getFullYear() !== n.getFullYear() ? { year: "numeric" } : {}) }); };
const draft = (m: Msg) => `Hi ${m.name.split(" ")[0] || "there"},\n\nThank you for writing to 22° North. \n\nWarm regards,\n22° North`;

// The contact form inbox: waiting messages first, a panel to read and reply, one tap to mark done.
export function Messages({ api, say }: { api: Api; say: Say }) {
  const [rows, setRows] = useState<Msg[] | null>(null), [failed, setFailed] = useState(false), [show, setShow] = useState<"open" | "done" | "all">("open"), [sel, setSel] = useState<number | null>(null);
  const load = () => api("/api/admin/messages").then((r) => (r.ok ? (setRows(r.data.messages), setFailed(false)) : setFailed(true)));
  useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  async function mark(m: Msg, handled: boolean) {
    const r = await api("/api/admin/messages", { method: "PATCH", body: JSON.stringify({ id: m.id, handled }) });
    if (!r.ok) say(plainError(r, "Could not update that message."), true); else say(handled ? "Marked as answered." : "Moved back to waiting.");
    if (r.ok) setSel(null);
    load();
  }
  async function del(m: Msg) { const r = await api("/api/admin/messages", { method: "DELETE", body: JSON.stringify({ id: m.id }) }); say(r.ok ? "Message deleted." : "Could not delete that message.", !r.ok); if (r.ok) setSel(null); load(); }
  const sorted = useMemo(() => [...(rows ?? [])].sort((a, b) => Number(a.handled) - Number(b.handled) || (a.createdAt < b.createdAt ? 1 : -1)), [rows]);
  if (failed && !rows) return <EmptyState icon={Inbox} title="Could not load your messages" hint="Check your connection, then try again." action={<Button onClick={load}>Try again</Button>} />;
  const waiting = sorted.filter((m) => !m.handled).length, list = sorted.filter((m) => show === "all" || (show === "done") === m.handled), cur = sel !== null ? rows?.find((m) => m.id === sel) : null;
  return <div className="p2c-stack">
    {cur && <Reader key={cur.id} m={cur} onClose={() => setSel(null)} mark={mark} del={del} />}
    {rows && rows.length > 0 && <FilterBar chips={[{ key: "open", label: "Waiting for you", count: waiting }, { key: "done", label: "Answered", count: rows.length - waiting }, { key: "all", label: "All", count: rows.length }]} active={show} onChip={(k) => setShow(k as typeof show)} />}
    {!rows ? <SkeletonRows rows={5} cols={2} />
      : list.length === 0 ? (rows.length === 0
        ? <EmptyState icon={Inbox} title="No messages yet" hint="When someone writes to you through the Contact page, their message appears here. You can reply by email from this screen." />
        : show === "open" ? <EmptyState icon={CheckCheck} title="You have answered everyone" hint="New messages from the Contact page will show up here." action={<Button variant="outline" onClick={() => setShow("done")}>See answered messages</Button>} />
        : <EmptyState compact icon={Inbox} title="Nothing here" hint="Nothing has been marked as answered yet." />)
      : <ul className="p2c-inbox" aria-label="Messages">{list.map((m) => <li key={m.id}>
        <button type="button" className={"p2c-msg" + (m.handled ? " done" : "")} onClick={() => setSel(m.id)}>
          <span className="p2c-dot" aria-hidden="true" />
          <span className="p2c-msg-main"><span className="p2c-msg-top"><b>{m.name}{m.topic ? <span className="p2c-mute"> · {m.topic}</span> : null}</b><time dateTime={m.createdAt}>{stamp(m.createdAt)}</time></span>
            <span className="p2c-msg-text">{m.message}</span></span>
          <span className="p2c-msg-st">{m.handled ? <StatusPill tone="ok">Answered</StatusPill> : <StatusPill tone="warn">Needs an answer</StatusPill>}</span>
        </button></li>)}</ul>}
  </div>;
}

function Reader({ m, onClose, mark, del }: { m: Msg; onClose: () => void; mark: (m: Msg, handled: boolean) => void; del: (m: Msg) => void }) {
  const [text, setText] = useState(draft(m));
  const href = `mailto:${m.email}?subject=${encodeURIComponent(`Re: your message to 22° North (${ref(m.id)})`)}&body=${encodeURIComponent(text)}`;
  return <SidePanel open onOpenChange={(o) => !o && onClose()} title={m.name} subtitle={`${m.email}, ${when(m.createdAt)}, ${ref(m.id)}${m.topic ? `, ${m.topic}` : ""}`} status={m.handled ? <StatusPill tone="ok">Answered</StatusPill> : <StatusPill tone="warn">Needs an answer</StatusPill>}
    footer={<>
      <Button asChild><a href={href}><Mail size={15} aria-hidden="true" />Reply by email</a></Button>
      {m.handled ? <Button variant="outline" onClick={() => mark(m, false)}><RotateCcw size={15} aria-hidden="true" />Move back to waiting</Button> : <Button variant="outline" onClick={() => mark(m, true)}><CheckCheck size={15} aria-hidden="true" />Mark as answered</Button>}
      <ConfirmButton danger message={`Delete the message from ${m.name} for good?`} onConfirm={() => del(m)}><Trash2 size={15} aria-hidden="true" />Delete</ConfirmButton>
    </>}>
    <div className="p2c-pstack">
      <section aria-labelledby="p2c-mh"><h3 id="p2c-mh" className="p2c-h">What they wrote</h3><p className="p2c-quote">{m.message}</p></section>
      <section aria-labelledby="p2c-rh"><h3 id="p2c-rh" className="p2c-h">Your reply</h3>
        <div className="p2c-chips" role="group" aria-label="Ready-made replies">{REPLIES.map((t) => <Button key={t.key} type="button" size="sm" variant="outline" onClick={() => setText(fillReply(t.body, m))}>{t.label}</Button>)}</div>
        <textarea className="p2c-input p2c-ta" rows={7} aria-label="Your reply" value={text} onChange={(e) => setText(e.target.value)} />
        <p className="p2c-mute">&quot;Reply by email&quot; opens your email app with this text and their address filled in. Come back and press &quot;Mark as answered&quot; once it is sent.</p></section>
    </div>
  </SidePanel>;
}
