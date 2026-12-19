"use client";
import { useCallback, useEffect, useState } from "react";
import { Send, ShoppingCart } from "lucide-react";
import { Button } from "@/components/ui/button";
import { inrPaise } from "../../lib/money";
import type { Api } from "./AdminViews";
import { DataTable, EmptyState, FilterBar, InlineStatus, SkeletonStats, StatCard, StatusPill, useConfirm } from "./ui";

type Cart = { email: string; savedAt: string; remindedAt: string | null; lines: { name: string; qty: number; paise: number }[]; valuePaise: number; recovered: boolean; orderId: string | null; recoveredPaise: number; optedOut: boolean; canRemind: boolean };
type Totals = { saved: number; reminded: number; recovered: number; recoveredPaise: number; atRiskPaise: number };
const age = (d: string) => { const m = Math.max(1, Math.round((Date.now() - new Date(d).getTime()) / 60000)); return m < 60 ? `${m} min` : m < 1440 ? `${Math.round(m / 60)} h` : `${Math.round(m / 1440)} d`; };
const ERR: Record<string, string> = { already_reminded: "They were already reminded.", opted_out: "They asked not to be emailed, so nothing was sent.", already_ordered: "They have ordered since, so no reminder is needed.", unavailable_items: "Something in that bag is sold out or gone, so no reminder was sent.", gone: "That cart has expired.", email_not_set_up: "Email is not set up yet (Resend key missing).", send_failed: "The email could not be sent. Try again." };

// Checkouts where someone typed an email and left, and whether they came back.
export default function Carts({ api, say }: { api: Api; say: (t: string, bad?: boolean) => void }) {
  const ask = useConfirm();
  const [d, setD] = useState<{ carts: Cart[]; totals: Totals; history: boolean; emailReady: boolean } | null>(null), [busy, setBusy] = useState(""), [show, setShow] = useState<"all" | "open" | "won">("all"), [failed, setFailed] = useState(false);
  const load = useCallback(() => { api("/api/admin/carts", { cache: "no-store" }).then((r) => { if (r.ok) { setD(r.data); setFailed(false); } else { setFailed(true); say("Could not load carts. Try Refresh.", true); } }); }, [api, say]);
  useEffect(load, [load]);
  async function remind(c: Cart) {
    if (!ask(`Send ${c.email} one reminder email about their bag? Each person is only reminded once.`)) return;
    setBusy(c.email);
    const r = await api("/api/admin/carts", { method: "POST", body: JSON.stringify({ email: c.email }) });
    setBusy("");
    say(r.ok ? `Reminder sent to ${c.email}.` : r.status === 429 ? "That is a lot of reminders in a short time. Try again soon." : ERR[r.data?.error] ?? "Could not send. Try again.", !r.ok);
    load();
  }
  if (failed && !d) return <EmptyState icon={ShoppingCart} title="Could not load saved carts" hint="Check your connection, then try again." action={<Button onClick={load}>Try again</Button>} />;
  const t = d?.totals, all = d?.carts ?? [], won = all.filter((c) => c.recovered).length, rows = all.filter((c) => show === "all" || (show === "won") === c.recovered);
  return <div className="p2c-stack">
    <p className="p2c-lede">When someone types their email at checkout and leaves, their bag is saved here for 30 days. You can send each person one friendly reminder, and never to anyone who unsubscribed.</p>
    {!d ? <SkeletonStats n={4} /> : <div className="adx-stats">
      <StatCard label="Bags saved" value={t!.saved} hint="Last 30 days" />
      <StatCard label="Reminded" value={t!.reminded} hint={t!.saved ? `${t!.reminded} of ${t!.saved}` : "None yet"} />
      <StatCard label="Came back and ordered" value={t!.recovered} hint={t!.reminded ? `${Math.round((t!.recovered / t!.reminded) * 100)}% of reminded` : "After a reminder or on their own"} />
      <StatCard label="Sales won back" value={inrPaise(t!.recoveredPaise)} hint={t!.atRiskPaise ? `${inrPaise(t!.atRiskPaise)} still waiting` : "Nothing waiting"} />
    </div>}
    {d && !d.history && <InlineStatus tone="info" detail="Run the 0021 update in Supabase to keep a longer record and see who came back.">Only the last few days of carts are shown</InlineStatus>}
    {d && !d.emailReady && <InlineStatus tone="warn" detail="Add the Resend email key in Vercel, then reminders can be sent from here.">Email is not set up yet, so reminders cannot be sent</InlineStatus>}
    {(!d || all.length > 0) && <FilterBar chips={[{ key: "all", label: "All", count: d ? all.length : undefined }, { key: "open", label: "Not ordered yet", count: d ? all.length - won : undefined }, { key: "won", label: "Came back", count: d ? won : undefined }]} active={show} onChip={(k) => setShow(k as typeof show)} />}
    <DataTable<Cart> loading={!d} mobileCards rows={rows} rowKey={(c) => c.email}
      empty={all.length === 0
        ? <EmptyState icon={ShoppingCart} title="No saved carts yet" hint="Checkout asks for an email first. When someone fills a bag, enters their email and leaves, it appears here and you can nudge them with one tap." />
        : <EmptyState compact icon={ShoppingCart} title="Nothing in this view" hint={show === "won" ? "No one has come back to order yet." : "Everyone here has ordered."} />}
      columns={[
        { key: "e", header: "Customer", primary: true, render: (c) => <b className="p2c-wrap">{c.email}</b> },
        { key: "b", header: "In the bag", render: (c) => <span className="p2c-clamp">{c.lines.map((l) => `${l.name}${l.qty > 1 ? ` × ${l.qty}` : ""}`).join(", ")}</span> },
        { key: "w", header: "Worth", num: true, render: (c) => inrPaise(c.valuePaise) },
        { key: "a", header: "Left", render: (c) => `${age(c.savedAt)} ago` },
        { key: "r", header: "Reminder", render: (c) => c.optedOut ? <StatusPill tone="neutral" title="They asked not to get emails">Unsubscribed</StatusPill> : c.remindedAt ? <StatusPill tone="info">Sent {age(c.remindedAt)} ago</StatusPill> : <span className="p2c-mute">Not sent yet</span> },
        { key: "x", header: "Result", render: (c) => c.recovered ? <StatusPill tone="ok">Ordered {inrPaise(c.recoveredPaise)}</StatusPill> : <StatusPill tone="warn">Has not ordered</StatusPill> },
        { key: "go", header: <span className="sr-only">Action</span>, actions: true, render: (c) => c.canRemind ? <Button disabled={!!busy || !d?.emailReady} onClick={() => remind(c)}><Send size={15} aria-hidden="true" />{busy === c.email ? "Sending..." : "Send reminder"}</Button> : null },
      ]} />
  </div>;
}
