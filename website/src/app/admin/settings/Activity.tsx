"use client";
import { useEffect, useMemo, useState } from "react";
import type { Api } from "../AdminViews";
import { EmptyState, FilterBar, SkeletonRows, StatusPill } from "../ui";
import { History } from "lucide-react";

type Entry = { id: number; admin_email: string; action: string; target: string; detail: string; created_at: string };
type Kind = "all" | "orders" | "stock" | "inbox" | "marketing" | "team" | "attention";
const KINDS: { key: Kind; label: string }[] = [{ key: "all", label: "Everything" }, { key: "orders", label: "Orders" }, { key: "stock", label: "Products and stock" }, { key: "inbox", label: "Messages and reviews" }, { key: "marketing", label: "Offers" }, { key: "team", label: "Team and settings" }, { key: "attention", label: "Needs a look" }];

const isAlarm = (a: string) => a === a.toUpperCase() && /[A-Z]{3}/.test(a) || a === "email not sent";
function kindOf(a: string): Exclude<Kind, "all" | "attention"> {
  const x = a.toLowerCase();
  if (/^(team|refund limit|settings|site content|cod rules)/.test(x)) return "team";
  if (/^(coupon|gift card|cart reminder)/.test(x)) return "marketing";
  if (/^(message|review)/.test(x)) return "inbox";
  if (/^(stock|product|cost price|back in stock)/.test(x)) return "stock";
  return "orders";
}
const who = (e: string) => e.split("@")[0];

/** One plain sentence per log line: "Asha shipped order 22N-1042". The raw detail follows in quieter type. */
function sentence(e: Entry): { text: string; detail: string } {
  const a = e.action.toLowerCase(), t = e.target, d = e.detail;
  const o = t ? `order ${t}` : "an order";
  const M: [RegExp, string, string?][] = [
    [/^partial refund$/, `partly refunded ${o}`], [/^refund$/, `refunded ${o}`],
    [/^ship$/, `shipped ${o}`, "Tracking"], [/^cancel shipment$/, `cancelled the courier booking for ${o}`, "Tracking"],
    [/^cod confirmed$/, `confirmed cash on delivery for ${o}`], [/^cod unconfirmed$/, `marked cash on delivery as not confirmed for ${o}`],
    [/^cod remitted undone$/, `undid the cash payout mark on ${o}`], [/^cod remitted$/, `marked the cash from ${o} as received`],
    [/^address edit$/, `changed the delivery address on ${o}`], [/^manual order$/, `added ${o} by hand`],
    [/^undelivered: customer reached$/, `noted the customer was reached about ${o}`], [/^undelivered: cancelled, restocked$/, `cancelled ${o} and put the stock back`], [/^rto received, restocked$/, `received the returned parcel for ${o} and restocked it`],
    [/^return /, `${e.action.replace(/^return /, "marked return ")} for ${o}`.replace("marked return ", "set the return to ")],
    [/^email not sent$/, `could not email the customer about ${o}`],
    [/^stock$/, `changed stock for ${t || "a product"}`, "Stock"], [/^stock import$/, "imported stock from a spreadsheet"], [/^product import$/, "imported products from a spreadsheet"],
    [/^product added$/, `added the product ${t}`], [/^product edited$/, `edited the product ${t}`], [/^product shown$/, `showed the product ${t} on the site`], [/^product hidden$/, `hid the product ${t} from the site`], [/^product removed or reset$/, `removed or reset the product ${t}`],
    [/^cost price$/, "updated cost prices"], [/^back in stock$/, "sent back-in-stock emails"],
    [/^message answered$/, "marked a message as answered"], [/^message reopened$/, "reopened a message"], [/^message deleted$/, "deleted a message"],
    [/^review (approved|rejected|pending)$/, "changed a review"], [/^review deleted$/, "deleted a review"],
    [/^coupon created$/, `created the coupon ${t}`], [/^coupon on$/, `switched on the coupon ${t}`], [/^coupon off$/, `switched off the coupon ${t}`], [/^coupon deleted$/, `deleted the coupon ${t}`],
    [/^gift card issued$/, `issued the gift card ${t}`], [/^gift card on$/, `switched on the gift card ${t}`], [/^gift card off$/, `switched off the gift card ${t}`], [/^cart reminder$/, `sent a cart reminder to ${t}`],
    [/^team added$/, `added ${t} to the team`], [/^team changed$/, `changed the access for ${t}`], [/^team removed$/, `removed ${t} from the team`], [/^refund limit$/, "changed the refund limit for managers"],
    [/^settings$/, "changed the shipping and cash on delivery settings"], [/^site content$/, "edited the site content"], [/^cod rules saved$/, "saved the cash on delivery rules"], [/^customer notes$/, `edited the notes on ${t}`],
  ];
  for (const [re, text] of M) if (re.test(a)) return { text, detail: d };
  if (isAlarm(e.action)) return { text: `${e.action.charAt(0)}${e.action.slice(1).toLowerCase()}${t ? ` on ${t}` : ""}`, detail: d };
  return { text: `${e.action}${t ? ` ${t}` : ""}`, detail: d };
}

const dayKey = (s: string) => new Date(s).toDateString();
function dayLabel(s: string) {
  const d = new Date(s), t = new Date(), y = new Date(); y.setDate(t.getDate() - 1);
  if (d.toDateString() === t.toDateString()) return "Today";
  if (d.toDateString() === y.toDateString()) return "Yesterday";
  return d.toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long", year: d.getFullYear() === t.getFullYear() ? undefined : "numeric" });
}
const hhmm = (s: string) => new Date(s).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" });

export function Activity({ api }: { api: Api }) {
  const [rows, setRows] = useState<Entry[] | null>(null), [failed, setFailed] = useState(false), [kind, setKind] = useState<Kind>("all"), [person, setPerson] = useState(""), [q, setQ] = useState("");
  useEffect(() => { api("/api/admin/activity").then((r) => (r.ok ? setRows(r.data.entries) : setFailed(true))); }, [api]);

  const people = useMemo(() => [...new Set((rows ?? []).map((r) => r.admin_email).filter(Boolean))].sort(), [rows]);
  const counts = useMemo(() => { const c: Record<string, number> = { all: rows?.length ?? 0, attention: 0, orders: 0, stock: 0, inbox: 0, marketing: 0, team: 0 }; (rows ?? []).forEach((r) => { c[kindOf(r.action)]++; if (isAlarm(r.action)) c.attention++; }); return c; }, [rows]);
  const shown = useMemo(() => {
    const n = q.trim().toLowerCase();
    return (rows ?? []).filter((r) => (kind === "all" || (kind === "attention" ? isAlarm(r.action) : kindOf(r.action) === kind)) && (!person || r.admin_email === person) && (!n || `${r.admin_email} ${r.action} ${r.target} ${r.detail} ${sentence(r).text}`.toLowerCase().includes(n)));
  }, [rows, kind, person, q]);
  const days = useMemo(() => { const g: { key: string; label: string; items: Entry[] }[] = []; for (const r of shown) { const k = dayKey(r.created_at); let x = g[g.length - 1]; if (!x || x.key !== k) { x = { key: k, label: dayLabel(r.created_at), items: [] }; g.push(x); } x.items.push(r); } return g; }, [shown]);

  if (!rows) return failed ? <EmptyState icon={History} title="Could not load the activity" hint="Press Refresh at the top to try again." /> : <div className="ad-panel" aria-busy="true" aria-label="Loading"><SkeletonRows rows={6} cols={3} /></div>;
  if (rows.length === 0) return <div className="ad-panel"><EmptyState icon={History} title="Nothing recorded yet" hint="Shipping an order, a refund, a stock change or an answered message will appear here with who did it and when." /></div>;
  const filtered = kind !== "all" || !!person || !!q.trim();
  return <div className="adx-act">
    <FilterBar search={{ value: q, onChange: setQ, placeholder: "Search by person, order or word", label: "Search the activity" }}
      right={<label className="adx-pick"><span>Person</span><select value={person} onChange={(e) => setPerson(e.target.value)}><option value="">Everyone</option>{people.map((p) => <option key={p} value={p}>{p}</option>)}</select></label>}
      chips={KINDS.filter((k) => k.key !== "attention" || counts.attention > 0).map((k) => ({ key: k.key, label: k.label, count: counts[k.key] }))} active={kind} onChip={(k) => setKind(k as Kind)} />
    {days.length === 0 ? <div className="ad-panel"><EmptyState compact icon={History} title="Nothing matches" hint="Try a different word, or show everything." action={filtered ? <button type="button" className="ad-btn" onClick={() => { setKind("all"); setPerson(""); setQ(""); }}>Show everything</button> : undefined} /></div>
      : days.map((g) => <section key={g.key} className="adx-day" aria-label={g.label}><h2>{g.label}<span>{g.items.length}</span></h2>
        <ol className="adx-tl">{g.items.map((e) => { const s = sentence(e), alarm = isAlarm(e.action); return <li key={e.id} className={alarm ? "alarm" : undefined}>
          <time dateTime={e.created_at}>{hhmm(e.created_at)}</time>
          <div><p><b>{who(e.admin_email)}</b> {s.text}.{alarm && <> <StatusPill tone="warn">Needs a look</StatusPill></>}</p>{s.detail && <small>{s.detail}</small>}</div></li>; })}</ol></section>)}
    {rows.length >= 200 && <p className="adx-fine">Showing the latest 200 entries.</p>}
  </div>;
}
