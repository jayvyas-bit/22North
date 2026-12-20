"use client";
import { useCallback, useEffect, useState } from "react";
import type { Api } from "./AdminViews";
import { Button } from "@/components/ui/button";
import { PackageX } from "lucide-react";
import { DataTable, EmptyState, Field, FilterBar, FormSection, StatusPill, useConfirm, type Col, type Tone } from "./ui";

type Say = (t: string, bad?: boolean) => void;
type Rules = { blockPhones: string[]; blockEmails: string[]; blockPincodes: string[]; autoBlockOn: boolean; autoBlockAfter: number; maxRupees: number };
type Row = { id: string; name: string; phone: string; email: string; city: string; pincode: string; method: string; totalPaise: number; status: string; trackingRef: string | null; issue: "ndr" | "rto_initiated" | "rto_delivered"; attempts: number; reason: string; contacted: boolean; restocked: boolean; rtoCount: number; createdAt: string };
const ISSUE: Record<string, string> = { ndr: "Courier could not deliver", rto_initiated: "On its way back to us", rto_delivered: "Back at our warehouse" };
const ITONE: Record<string, Tone> = { ndr: "warn", rto_initiated: "info", rto_delivered: "neutral" };
const rupees = (p: number) => "₹" + Math.round(p / 100).toLocaleString("en-IN");
const lines = (v: string) => v.split(/[\s,;]+/).map((x) => x.trim()).filter(Boolean);

export default function CodRisk({ api, say }: { api: Api; say: Say }) {
  const ask0 = useConfirm();
  const [rows, setRows] = useState<Row[] | null>(null), [rules, setRules] = useState<Rules | null>(null), [ready, setReady] = useState(true), [canEdit, setCan] = useState(true);
  const [txt, setTxt] = useState({ phones: "", emails: "", pins: "", after: "2", cap: "0" }), [busy, setBusy] = useState(""), [f, setF] = useState<"open" | "done">("open");
  const fill = (r: Rules) => { setRules(r); setTxt({ phones: r.blockPhones.join("\n"), emails: r.blockEmails.join("\n"), pins: r.blockPincodes.join("\n"), after: String(r.autoBlockAfter), cap: String(r.maxRupees) }); };
  const load = useCallback(() => { api("/api/admin/cod-risk", { cache: "no-store" }).then((r) => { if (r.ok) { setRows(r.data.rows); setReady(r.data.ready); setCan(r.data.canEdit); setRules((cur) => cur ?? r.data.rules); setTxt((t) => (t.phones || t.emails || t.pins ? t : { phones: r.data.rules.blockPhones.join("\n"), emails: r.data.rules.blockEmails.join("\n"), pins: r.data.rules.blockPincodes.join("\n"), after: String(r.data.rules.autoBlockAfter), cap: String(r.data.rules.maxRupees) })); } else say("Could not load this page.", true); }); }, [api, say]);
  useEffect(load, [load]);

  async function saveRules(next: Rules, msg = "Saved. New orders follow these rules straight away.") {
    setBusy("rules"); const r = await api("/api/admin/cod-risk", { method: "PUT", body: JSON.stringify(next) }); setBusy("");
    if (r.ok) { fill(r.data.rules); say(msg); } else say(r.status === 403 ? "Only the owner can change these rules." : "Could not save. Check the numbers and try again.", true);
  }
  const submit = (e: React.FormEvent) => {
    e.preventDefault(); if (!rules) return;
    const after = Number(txt.after), cap = Number(txt.cap);
    if (!Number.isInteger(after) || after < 1 || after > 20 || !Number.isInteger(cap) || cap < 0) return say("Use whole numbers: 1 to 20 failed deliveries, and 0 or more rupees.", true);
    saveRules({ ...rules, blockPhones: lines(txt.phones), blockEmails: lines(txt.emails), blockPincodes: lines(txt.pins), autoBlockAfter: after, maxRupees: cap });
  };
  async function act(o: Row, action: "contacted" | "cancel" | "received") {
    const ask = action === "cancel" ? `Cancel ${o.id} and put the items back in stock? Only do this if the parcel will not be delivered.` : action === "received" ? `Is the parcel for ${o.id} physically back with you? The items go back in stock.` : "";
    if (ask && !ask0(ask)) return;
    setBusy(o.id + action); const r = await api("/api/admin/cod-risk", { method: "PATCH", body: JSON.stringify({ id: o.id, action }) }); setBusy("");
    if (r.ok) { say(action === "contacted" ? "Noted." : "Done. Stock is back."); load(); }
    else say(r.data?.error === "not_allowed" ? "Nothing to do: this order was already cancelled or restocked." : "Could not do that. Try again.", true);
  }
  async function blockPhone(o: Row) {
    if (!rules || !ask0(`Switch off cash on delivery for ${o.phone}? They can still pay online.`)) return;
    saveRules({ ...rules, blockPhones: [...new Set([...rules.blockPhones, o.phone])] }, `${o.phone} can no longer use cash on delivery.`);
  }

  if (!rows || !rules) return <DataTable columns={[]} rows={[]} rowKey={() => ""} loading />;
  const shown = rows.filter((o) => (f === "done") === o.restocked), nOpen = rows.filter((o) => !o.restocked).length;
  const cols: Col<Row>[] = [
    { key: "o", header: "Order", primary: true, render: (o) => <><b>{o.id}</b><small className="adx-sub">{rupees(o.totalPaise)} · {o.method === "cod" ? "cash on delivery" : "paid online"}</small>{o.trackingRef && <small className="adx-sub">{o.trackingRef}</small>}</> },
    { key: "what", header: "What happened", render: (o) => <><StatusPill tone={o.restocked ? "ok" : ITONE[o.issue]}>{o.restocked ? "Cancelled and restocked" : ISSUE[o.issue]}</StatusPill>{o.issue === "ndr" && <small className="adx-sub">{o.attempts} {o.attempts === 1 ? "attempt" : "attempts"}{o.contacted ? ", customer reached" : ""}</small>}{o.reason && <small className="adx-sub">{o.reason}</small>}</> },
    { key: "c", header: "Customer", render: (o) => <><span>{o.name}</span><a className="adx-sub" href={`tel:${o.phone}`}>{o.phone}</a><small className="adx-sub">{o.city} {o.pincode}</small></> },
    { key: "n", header: "Failed COD before", num: true, render: (o) => (o.rtoCount ? <b>{o.rtoCount}</b> : "0") },
    { key: "a", header: <span className="sr-only">Actions</span>, actions: true, hideLabel: true, width: "230px", render: (o) => <div className="adx-rowacts">
      {!o.restocked && o.issue === "ndr" && <><Button size="sm" disabled={!!busy || o.contacted} onClick={() => act(o, "contacted")}>{o.contacted ? "Customer reached" : "I spoke to them"}</Button><Button size="sm" variant="outline" disabled={!!busy} onClick={() => act(o, "cancel")}>Cancel and restock</Button></>}
      {!o.restocked && o.issue !== "ndr" && <Button size="sm" disabled={!!busy} onClick={() => act(o, "received")}>Parcel is back, restock</Button>}
      {o.method === "cod" && canEdit && !rules.blockPhones.includes(o.phone) && <Button size="sm" variant="ghost" disabled={!!busy} onClick={() => blockPhone(o)}>Stop COD for this phone</Button>}
      {!o.restocked && o.issue === "ndr" && o.contacted && <small className="adx-sub">Now ask the courier to try again in their panel.</small>}
      {o.method === "online" && o.restocked && <small className="adx-sub">Paid online: refund it from Orders if needed.</small>}
    </div> },
  ];
  return <div className="adx-orders">
    {!ready && <p className="adx-hint adx-warnbox">Delivery problems are not tracked yet. Ask your developer to run the 0020_cod_risk database update. The rules below still work.</p>}
    <p className="adx-hint">These fill in by themselves when the courier reports a delivery that failed or a parcel coming back. Couriers call these NDR (not delivered) and RTO (returned to origin). Cancelling or restocking here puts the items back in stock once only.</p>
    <FilterBar chips={[{ key: "open", label: "Needs action", count: nOpen }, { key: "done", label: "Done", count: rows.length - nOpen }]} active={f} onChip={(k) => setF(k as "open" | "done")} />
    <DataTable columns={cols} rows={shown} rowKey={(o) => o.id} mobileCards empty={<EmptyState icon={PackageX} title={f === "open" ? "Nothing to chase." : "Nothing here yet."} hint={f === "open" ? "No failed deliveries or returning parcels right now." : "Handled orders move here."} />} />
    <form onSubmit={submit} className="adx-mform">
      <FormSection title="Cash on delivery rules" description="Customers affected can still pay online. At checkout they are told cash on delivery is not available for this order.">
        <label className="adx-switchrow"><span><b>Stop COD after repeated failed deliveries</b><small>Counts parcels returned to you from the same phone or email.</small></span><input type="checkbox" className="adx-switch" role="switch" checked={rules.autoBlockOn} disabled={!canEdit} onChange={(e) => setRules({ ...rules, autoBlockOn: e.target.checked })} /></label>
        {rules.autoBlockOn && <Field label="Number of failed deliveries before COD stops"><input className="ad-in" type="number" min={1} max={20} step={1} value={txt.after} disabled={!canEdit} onChange={(e) => setTxt({ ...txt, after: e.target.value })} /></Field>}
        <Field label="Largest COD order, in rupees" hint="0 means no limit."><input className="ad-in" type="number" min={0} step={1} value={txt.cap} disabled={!canEdit} onChange={(e) => setTxt({ ...txt, cap: e.target.value })} /></Field>
        <Field label="Blocked phone numbers" hint="One per line."><textarea className="ad-in" rows={4} value={txt.phones} disabled={!canEdit} onChange={(e) => setTxt({ ...txt, phones: e.target.value })} /></Field>
        <Field label="Blocked emails" hint="One per line."><textarea className="ad-in" rows={3} value={txt.emails} disabled={!canEdit} onChange={(e) => setTxt({ ...txt, emails: e.target.value })} /></Field>
        <Field label="Pincodes with no COD" hint="One per line, 6 digits."><textarea className="ad-in" rows={3} value={txt.pins} disabled={!canEdit} onChange={(e) => setTxt({ ...txt, pins: e.target.value })} /></Field>
      </FormSection>
      <div className="adx-savebar adx-msave"><span className="adx-savebar-msg">{canEdit ? "New orders follow these rules straight away." : "Only the owner can change these rules."}</span><Button size="lg" type="submit" disabled={busy === "rules" || !canEdit}>{busy === "rules" ? "Saving…" : "Save rules"}</Button></div>
    </form>
  </div>;
}
