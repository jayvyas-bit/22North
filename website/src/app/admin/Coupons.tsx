"use client";
import { useEffect, useMemo, useState } from "react";
import { Gift, Plus, TicketPercent } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { useShop } from "../../site/catalog-context";
import { inrPaise } from "../../lib/money";
import { plainError } from "./plain";
import type { Api } from "./AdminViews";
import { ConfirmButton, DataTable, EmptyState, Field, FilterBar, FormSection, InlineStatus, SkeletonRows, StatusPill, type Col, type Tone } from "./ui";

type Say = (t: string, bad?: boolean) => void;
type Coupon = { code: string; kind: "percent" | "flat" | "shipping"; value: number; min_subtotal_rupees: number; max_uses: number | null; used: number; expires_at: string | null; active: boolean; starts_at?: string | null; first_order_only?: boolean | null; once_per_customer?: boolean | null; max_discount_rupees?: number | null; product_ids?: string[] | null; collections?: string[] | null };
const CP0 = { code: "", kind: "percent", value: "", min: "", max: "", starts: "", expires: "", cap: "", first: false, once: false, products: [] as string[], collections: [] as string[] };
type Form = typeof CP0;
const rs = (n: number) => inrPaise(n * 100);
const short = (d: string) => new Date(d).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" });
const list = (a: string[]) => (a.length < 3 ? a.join(" and ") : `${a.slice(0, -1).join(", ")} and ${a[a.length - 1]}`);

type Parts = { kind: string; value: number; cap?: number | null; min?: number | null; max?: number | null; first?: boolean | null; once?: boolean | null; products: number; collections: string[]; starts?: string | null; ends?: string | null };
/** One readable sentence for a code, for example "20% off up to Rs 500, first orders only, until 31 Jan 2027". Never truncated. */
function sentence(p: Parts) {
  const gives = p.kind === "shipping" ? "Free delivery" : p.kind === "percent" ? (p.value ? `${p.value}% off${p.cap ? ` up to ${rs(p.cap)}` : ""}` : "Percent off") : p.value ? `${rs(p.value)} off` : "Rupees off";
  const bits = [gives];
  if (p.min) bits.push(`on orders of ${rs(p.min)} or more`);
  const who = [p.first && "first orders only", p.once && "once per customer"].filter(Boolean) as string[];
  if (who.length) bits.push(who.join(", "));
  const only = [...p.collections.map((c) => `the ${c} collection`), ...(p.products ? [`${p.products} chosen ${p.products === 1 ? "piece" : "pieces"}`] : [])];
  if (only.length) bits.push(`only on ${list(only)}`);
  if (p.starts && p.ends) bits.push(`from ${short(p.starts)} until ${short(p.ends)}`);
  else if (p.ends) bits.push(`until ${short(p.ends)}`);
  else if (p.starts) bits.push(`from ${short(p.starts)}`);
  if (p.max) bits.push(`${p.max} ${p.max === 1 ? "use" : "uses"} in total`);
  return bits.join(", ") + ".";
}
const day = (v: string, end: boolean) => (v ? new Date(v + (end ? "T23:59:59+05:30" : "T00:00:00+05:30")).toISOString() : null);

function status(c: Coupon): { tone: Tone; text: string; key: string } {
  const now = new Date();
  if (!c.active) return { tone: "neutral", text: "Off", key: "off" };
  if (c.max_uses !== null && c.used >= c.max_uses) return { tone: "warn", text: "Used up", key: "done" };
  if (c.expires_at && new Date(c.expires_at) <= now) return { tone: "warn", text: "Ended", key: "done" };
  if (c.starts_at && new Date(c.starts_at) > now) return { tone: "info", text: "Starts soon", key: "soon" };
  return { tone: "ok", text: "Live", key: "live" };
}

export default function Coupons({ api, say }: { api: Api; say: Say }) {
  const [rows, setRows] = useState<Coupon[] | null>(null), [failed, setFailed] = useState(false), [prods, setProds] = useState<{ id: string; name: string }[]>([]);
  const colls = useShop().collections.map((c) => c.name);
  const [f, setF] = useState<Form>(CP0), [open, setOpen] = useState(false), [tried, setTried] = useState(false), [busy, setBusy] = useState(false), [only, setOnly] = useState("all"), [q, setQ] = useState("");
  const load = () => api("/api/admin/coupons").then((r) => (r.ok ? (setRows(r.data.coupons), setFailed(false)) : setFailed(true)));
  useEffect(() => { load(); api("/api/admin/products").then((r) => r.ok && setProds((r.data.items ?? []).map((x: { id: string; name: string }) => ({ id: x.id, name: x.name })))); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const errs = useMemo(() => {
    const e: Partial<Record<"code" | "value" | "cap" | "max" | "dates", string>> = {};
    if (!/^[A-Za-z0-9]{3,24}$/.test(f.code.trim())) e.code = "Use 3 to 24 letters or numbers, no spaces.";
    if (f.kind !== "shipping") { const v = Number(f.value); if (!f.value || !Number.isFinite(v) || v < 1 || (f.kind === "percent" && v > 100) || v > 100000) e.value = f.kind === "percent" ? "Enter a percent from 1 to 100." : "Enter rupees from 1 to 100000."; }
    if (f.kind === "percent" && f.cap && Number(f.cap) < 1) e.cap = "Enter 1 or more, or leave it empty.";
    if (f.max && Number(f.max) < 1) e.max = "Enter 1 or more, or leave it empty.";
    if (f.starts && f.expires && f.starts > f.expires) e.dates = "The first day must be before the last day.";
    return e;
  }, [f]);
  const bad = Object.keys(errs).length > 0;
  const preview = sentence({ kind: f.kind, value: Number(f.value) || 0, cap: f.kind === "percent" && f.cap ? Number(f.cap) : null, min: f.min ? Number(f.min) : null, max: f.max ? Number(f.max) : null, first: f.first, once: f.once, products: f.products.length, collections: f.collections, starts: day(f.starts, false), ends: day(f.expires, true) });

  async function add(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    if (bad) { setTried(true); return say("Fix the highlighted fields first.", true); }
    setBusy(true);
    const body = { code: f.code.trim(), kind: f.kind, value: f.kind === "shipping" ? 0 : Number(f.value), minSubtotalRupees: f.min ? Number(f.min) : 0, maxUses: f.max ? Number(f.max) : null, expiresAt: day(f.expires, true), startsAt: day(f.starts, false),
      firstOrderOnly: f.first, oncePerCustomer: f.once, maxDiscountRupees: f.kind === "percent" && f.cap ? Number(f.cap) : null, productIds: f.products, collections: f.collections };
    const r = await api("/api/admin/coupons", { method: "POST", body: JSON.stringify(body) });
    setBusy(false);
    if (r.ok) { say(`Code ${body.code.toUpperCase()} created. It is live at checkout${f.starts ? " from its first day" : " now"}.`); setF(CP0); setTried(false); setOpen(false); load(); }
    else say(r.data?.error === "exists" ? "That code already exists. Pick another name." : r.data?.error === "migration_needed" ? "These options need the 0021 update run in Supabase first." : r.data?.detail === "starts_after_ends" ? "The first day must be before the last day." : "Check the fields. Codes are 3 to 24 letters or numbers, percent is 1 to 100.", true);
  }
  async function toggle(c: Coupon) { const r = await api("/api/admin/coupons", { method: "PATCH", body: JSON.stringify({ code: c.code, active: !c.active }) }); say(r.ok ? (c.active ? `${c.code} is off. Nobody can use it.` : `${c.code} is on.`) : "Could not update. Try again.", !r.ok); load(); }
  async function del(c: Coupon) { const r = await api("/api/admin/coupons", { method: "DELETE", body: JSON.stringify({ code: c.code }) }); say(r.ok ? `${c.code} deleted.` : "Could not delete. Try again.", !r.ok); load(); }
  const set = (k: keyof Form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value });
  const pick = (k: "products" | "collections", v: string) => setF({ ...f, [k]: f[k].includes(v) ? f[k].filter((x) => x !== v) : [...f[k], v] });
  const E = (k: keyof typeof errs) => (tried ? errs[k] : undefined);

  const counts = useMemo(() => { const c = { all: 0, live: 0, soon: 0, done: 0, off: 0 } as Record<string, number>; (rows ?? []).forEach((r) => { c.all++; c[status(r).key]++; }); return c; }, [rows]);
  const shown = (rows ?? []).filter((c) => (only === "all" || status(c).key === only) && (!q.trim() || c.code.toLowerCase().includes(q.trim().toLowerCase())));
  const cols: Col<Coupon>[] = [
    { key: "c", header: "Code", primary: true, render: (c) => <b className="adp-code">{c.code}</b> },
    { key: "r", header: "What it does", render: (c) => <span className="adp-sentence">{sentence({ kind: c.kind, value: c.value, cap: c.max_discount_rupees, min: c.min_subtotal_rupees, max: c.max_uses, first: c.first_order_only, once: c.once_per_customer, products: c.product_ids?.length ?? 0, collections: c.collections ?? [], starts: c.starts_at, ends: c.expires_at })}</span> },
    { key: "u", header: "Used", num: true, render: (c) => (c.max_uses !== null ? `${c.used} of ${c.max_uses}` : c.used) },
    { key: "s", header: "Status", render: (c) => { const s = status(c); return <StatusPill tone={s.tone}>{s.text}</StatusPill>; } },
    { key: "a", header: <span className="sr-only">Actions</span>, actions: true, render: (c) => <span className="adp-acts"><Button type="button" variant="outline" size="sm" onClick={() => toggle(c)}>{c.active ? "Turn off" : "Turn on"}</Button>
      <ConfirmButton size="sm" danger message={`Delete ${c.code}? Past orders keep their discount, but nobody can use this code again.`} onConfirm={() => del(c)}>Delete</ConfirmButton></span> },
  ];

  return <div className="adp-list">
    <FilterBar search={{ value: q, onChange: setQ, placeholder: "Search codes", label: "Search codes" }}
      chips={[{ key: "all", label: "All", count: counts.all }, { key: "live", label: "Live", count: counts.live }, { key: "soon", label: "Starts soon", count: counts.soon }, { key: "done", label: "Ended or used up", count: counts.done }, { key: "off", label: "Off", count: counts.off }]} active={only} onChip={setOnly}
      right={<Button type="button" onClick={() => setOpen(!open)} aria-expanded={open}><Plus size={16} />{open ? "Close" : "New discount code"}</Button>} />
    {open && <form className="adp-form adp-couponform" onSubmit={add} noValidate>
      <div className="adx-block">
        <FormSection title="What it gives" description="Pick the kind of discount and how much." columns={2}>
          <Field label="Code" required hint="What shoppers type at checkout. Capitals are added for you." error={E("code")}><input className="ad-in" value={f.code} onChange={set("code")} placeholder="WELCOME10" maxLength={24} autoCapitalize="characters" /></Field>
          <Field label="Kind of discount"><select className="ad-in" value={f.kind} onChange={set("kind")}><option value="percent">Percent off</option><option value="flat">Rupees off</option><option value="shipping">Free delivery</option></select></Field>
          {f.kind !== "shipping" && <Field label={f.kind === "percent" ? "Percent off" : "Rupees off"} required error={E("value")}><input className="ad-in" type="number" inputMode="numeric" min={1} max={f.kind === "percent" ? 100 : 100000} value={f.value} onChange={set("value")} /></Field>}
          {f.kind === "percent" && <Field label="Most it can take off, in rupees" hint="Optional. Stops a big order getting a huge discount." error={E("cap")}><input className="ad-in" type="number" inputMode="numeric" min={1} value={f.cap} onChange={set("cap")} /></Field>}
        </FormSection>
      </div>
      <div className="adx-block">
        <FormSection title="Who can use it" description="Leave everything off to let anyone use it." columns={2}>
          <label className="adp-chk adp-span"><Checkbox checked={f.first} onCheckedChange={(v) => setF({ ...f, first: v === true })} /><span>First order only <small>Only people who have never ordered with that email.</small></span></label>
          <label className="adp-chk adp-span"><Checkbox checked={f.once} onCheckedChange={(v) => setF({ ...f, once: v === true })} /><span>One use per customer <small>Each email can use it once.</small></span></label>
          <Field label="Smallest order, in rupees" hint="Optional. Counts the whole bag."><input className="ad-in" type="number" inputMode="numeric" min={0} value={f.min} onChange={set("min")} /></Field>
          <Field label="Total uses allowed" hint="Optional. It stops working after this many." error={E("max")}><input className="ad-in" type="number" inputMode="numeric" min={1} value={f.max} onChange={set("max")} /></Field>
          <div className="adp-span adp-pickgrp" role="group" aria-label="Only for these pieces">
            <span className="adp-lab">Only for these pieces <small>Leave empty for everything.</small></span>
            <div className="adp-pick">{colls.map((c) => <label key={c} className={"adp-opt" + (f.collections.includes(c) ? " on" : "")}><Checkbox checked={f.collections.includes(c)} onCheckedChange={() => pick("collections", c)} /><span>All {c}</span></label>)}
              {prods.map((x) => <label key={x.id} className={"adp-opt" + (f.products.includes(x.id) ? " on" : "")}><Checkbox checked={f.products.includes(x.id)} onCheckedChange={() => pick("products", x.id)} /><span>{x.name}</span></label>)}</div>
            {(f.products.length > 0 || f.collections.length > 0) && <p className="adx-note">The discount is worked out only on these pieces. The smallest order still counts the whole bag.</p>}
          </div>
        </FormSection>
      </div>
      <div className="adx-block">
        <FormSection title="When" description="Optional. Without dates, the code works until you turn it off." columns={2}>
          <Field label="First day"><input className="ad-in" type="date" value={f.starts} onChange={set("starts")} /></Field>
          <Field label="Last day" error={E("dates")}><input className="ad-in" type="date" value={f.expires} onChange={set("expires")} /></Field>
        </FormSection>
      </div>
      <div className="adp-savebar adp-previewbar" role="region" aria-label="Preview and save">
        <p className="adp-savemsg" aria-live="polite"><b>{f.code.trim() ? f.code.trim().toUpperCase() : "YOURCODE"}</b> {preview}</p>
        <Button type="button" variant="outline" onClick={() => { setOpen(false); setF(CP0); setTried(false); }}>Cancel</Button>
        <Button type="submit" disabled={busy}>{busy ? "Creating..." : "Create code"}</Button>
      </div>
    </form>}
    {failed && !rows ? <EmptyState icon={TicketPercent} title="Codes did not load" hint="Check your connection, then try again." action={<Button onClick={() => { setFailed(false); load(); }}>Try again</Button>} />
      : <DataTable<Coupon> mobileCards loading={!rows} rows={shown} rowKey={(c) => c.code} columns={cols}
        empty={rows && rows.length === 0 ? <EmptyState icon={TicketPercent} title="No discount codes yet" hint="A code is a way to say thank you or bring someone back. Make your first one in a minute." action={<Button onClick={() => setOpen(true)}><Plus size={16} />New discount code</Button>} />
          : <EmptyState icon={TicketPercent} title="No codes match" hint="Try a different search or filter." action={<Button variant="outline" onClick={() => { setOnly("all"); setQ(""); }}>Show all codes</Button>} />} />}
    <GiftCards api={api} say={say} />
  </div>;
}

type GiftCard = { code: string; initial_paise: number; balance_paise: number; recipient_email: string | null; note: string | null; expires_at: string | null; active: boolean };
function GiftCards({ api, say }: { api: Api; say: Say }) {
  const [rows, setRows] = useState<GiftCard[] | null>(null);
  const [f, setF] = useState({ rupees: "", email: "", note: "", expires: "" }), [tried, setTried] = useState(false), [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false), [reqId, setReqId] = useState(() => crypto.randomUUID()), [loadErr, setLoadErr] = useState("");
  const load = () => api("/api/admin/gift-cards").then((r) => { if (r.ok) { setRows(r.data.cards); setLoadErr(""); } else setLoadErr(plainError(r, "Could not load gift cards.")); });
  useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const amtErr = !f.rupees || Number(f.rupees) < 100 || Number(f.rupees) > 100000 ? "Enter an amount from 100 to 100000 rupees." : undefined;
  async function add(e: React.FormEvent) {
    e.preventDefault();
    if (pending) return;
    if (amtErr) { setTried(true); return say("Fix the amount first.", true); }
    setPending(true); // the same requestId is re-sent on a retry, so a double click or a slow network cannot make two cards
    const r = await api("/api/admin/gift-cards", { method: "POST", body: JSON.stringify({ requestId: reqId, rupees: Number(f.rupees), recipientEmail: f.email || null, note: f.note, expiresAt: f.expires ? new Date(f.expires + "T23:59:59+05:30").toISOString() : null }) });
    setPending(false);
    if (r.ok) { say(`Gift card ${r.data.code} created. Send this code to the buyer.`); setF({ rupees: "", email: "", note: "", expires: "" }); setTried(false); setOpen(false); setReqId(crypto.randomUUID()); load(); }
    else say(r.data?.message ?? (r.status === 400 ? "Check the fields. Amount is 100 to 100000 rupees." : plainError(r)), true);
  }
  async function toggle(c: GiftCard) { const r = await api("/api/admin/gift-cards", { method: "PATCH", body: JSON.stringify({ code: c.code, active: !c.active }) }); say(r.ok ? (c.active ? `${c.code} is off.` : `${c.code} is on.`) : "Could not update. Try again.", !r.ok); load(); }
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value });
  const gs = (c: GiftCard): { tone: Tone; text: string } => (!c.active ? { tone: "neutral", text: "Off" } : c.balance_paise === 0 ? { tone: "warn", text: "Spent" } : c.expires_at && new Date(c.expires_at) <= new Date() ? { tone: "warn", text: "Ended" } : { tone: "ok", text: "Live" });
  const cols: Col<GiftCard>[] = [
    { key: "c", header: "Code", primary: true, render: (c) => <b className="adp-code">{c.code}</b> },
    { key: "l", header: "Left", num: true, render: (c) => inrPaise(c.balance_paise) },
    { key: "o", header: "Of", num: true, render: (c) => inrPaise(c.initial_paise) },
    { key: "f", header: "For", render: (c) => c.recipient_email || c.note || <span className="adx-note">Not noted</span> },
    { key: "e", header: "Last day", render: (c) => (c.expires_at ? short(c.expires_at) : <span className="adx-note">No end</span>) },
    { key: "s", header: "Status", render: (c) => { const s = gs(c); return <StatusPill tone={s.tone}>{s.text}</StatusPill>; } },
    { key: "a", header: <span className="sr-only">Actions</span>, actions: true, render: (c) => <Button type="button" variant="outline" size="sm" onClick={() => toggle(c)}>{c.active ? "Turn off" : "Turn on"}</Button> },
  ];
  return <section className="adp-gifts" aria-labelledby="gc-h">
    <div className="adp-subhead"><div><h2 id="gc-h">Gift cards</h2><p className="adx-note">A card holds a rupee balance. The buyer types its code in the discount code box at checkout.</p></div>
      <Button type="button" variant="outline" onClick={() => setOpen(!open)} aria-expanded={open}><Gift size={16} />{open ? "Close" : "New gift card"}</Button></div>
    {open && <form className="adp-form" onSubmit={add} noValidate><div className="adx-block"><FormSection columns={2}>
      <Field label="Amount, in rupees" required error={tried ? amtErr : undefined} hint="From 100 to 100000."><input className="ad-in" type="number" inputMode="numeric" min={100} max={100000} value={f.rupees} onChange={set("rupees")} /></Field>
      <Field label="Recipient email" hint="Optional. For your records only, nothing is sent."><input className="ad-in" type="email" value={f.email} onChange={set("email")} /></Field>
      <Field label="Note" hint="Optional."><input className="ad-in" value={f.note} onChange={set("note")} maxLength={200} placeholder="Sold to Asha, Diwali gift" /></Field>
      <Field label="Last day" hint="Optional."><input className="ad-in" type="date" value={f.expires} onChange={set("expires")} /></Field>
    </FormSection><div className="adp-rowfoot"><Button type="submit" disabled={pending}>{pending ? "Creating..." : "Create gift card"}</Button></div></div></form>}
    {loadErr ? <InlineStatus tone="bad" detail="Reload the page to try again.">{loadErr}</InlineStatus> : !rows ? <SkeletonRows rows={3} cols={4} />
      : <DataTable<GiftCard> mobileCards rows={rows} rowKey={(c) => c.code} columns={cols} empty={<EmptyState compact icon={Gift} title="No gift cards yet" hint="Make one when someone buys a gift card from you directly." action={<Button variant="outline" onClick={() => setOpen(true)}>New gift card</Button>} />} />}
  </section>;
}
