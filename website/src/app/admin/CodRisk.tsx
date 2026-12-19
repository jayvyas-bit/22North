"use client";
import { useCallback, useEffect, useState } from "react";
import type { Api } from "./AdminViews";
import { Button } from "@/components/ui/button";

type Say = (t: string, bad?: boolean) => void;
type Rules = { blockPhones: string[]; blockEmails: string[]; blockPincodes: string[]; autoBlockOn: boolean; autoBlockAfter: number; maxRupees: number };
type Row = { id: string; name: string; phone: string; email: string; city: string; pincode: string; method: string; totalPaise: number; status: string; trackingRef: string | null; issue: "ndr" | "rto_initiated" | "rto_delivered"; attempts: number; reason: string; contacted: boolean; restocked: boolean; rtoCount: number; createdAt: string };
const ISSUE: Record<string, string> = { ndr: "Courier could not deliver", rto_initiated: "On its way back to us", rto_delivered: "Back at our warehouse" };
const rupees = (p: number) => "₹" + Math.round(p / 100).toLocaleString("en-IN");
const lines = (v: string) => v.split(/[\s,;]+/).map((x) => x.trim()).filter(Boolean);

export default function CodRisk({ api, say }: { api: Api; say: Say }) {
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
    if (ask && !window.confirm(ask)) return;
    setBusy(o.id + action); const r = await api("/api/admin/cod-risk", { method: "PATCH", body: JSON.stringify({ id: o.id, action }) }); setBusy("");
    if (r.ok) { say(action === "contacted" ? "Noted." : "Done. Stock is back."); load(); }
    else say(r.data?.error === "not_allowed" ? "Nothing to do: this order was already cancelled or restocked." : "Could not do that. Try again.", true);
  }
  async function blockPhone(o: Row) {
    if (!rules || !window.confirm(`Switch off cash on delivery for ${o.phone}? They can still pay online.`)) return;
    saveRules({ ...rules, blockPhones: [...new Set([...rules.blockPhones, o.phone])] }, `${o.phone} can no longer use cash on delivery.`);
  }

  if (!rows || !rules) return <p className="ad-empty">Loading…</p>;
  const shown = rows.filter((o) => (f === "done") === o.restocked);
  return <>
    {!ready && <div className="ad-panel"><p style={{ margin: 0 }}>Delivery problems are not tracked yet. Ask your developer to run the 0020_cod_risk database update. The rules below still work.</p></div>}
    <div className="ad-panel">
      <h3>Undelivered and returned orders</h3>
      <p style={{ marginTop: 0, color: "var(--ad-mute)" }}>These fill in by themselves when Delhivery reports a failed delivery or a return. Cancelling or restocking here puts the items back in stock once only.</p>
      <div className="ad-chips" style={{ marginBottom: 8 }}>{([["open", "Needs action"], ["done", "Done"]] as const).map(([k, l]) => <button key={k} className="ad-chip" aria-pressed={f === k} onClick={() => setF(k)}>{l} {rows.filter((o) => (k === "done") === o.restocked).length}</button>)}</div>
      {!shown.length ? <p className="ad-empty">{f === "open" ? "Nothing to chase. No undelivered or returned orders right now." : "Nothing here yet."}</p> :
        <div className="ad-tablewrap"><table>
          <thead><tr><th>Order</th><th>Customer</th><th>What happened</th><th>Failed COD before</th><th>Actions</th></tr></thead>
          <tbody>{shown.map((o) => <tr key={o.id}>
            <td><b>{o.id}</b><br />{rupees(o.totalPaise)} {o.method === "cod" ? "cash on delivery" : "paid online"}{o.trackingRef && <><br /><small>{o.trackingRef}</small></>}</td>
            <td>{o.name}<br /><a href={`tel:${o.phone}`}>{o.phone}</a><br /><small>{o.email}</small><br /><small>{o.city} {o.pincode}</small></td>
            <td>{ISSUE[o.issue]}{o.issue === "ndr" && <><br /><small>{o.attempts} {o.attempts === 1 ? "attempt" : "attempts"}</small></>}{o.reason && <><br /><small>{o.reason}</small></>}{o.contacted && <><br /><small>Customer reached</small></>}{o.restocked && <><br /><small>Cancelled and restocked</small></>}</td>
            <td>{o.rtoCount ? <b>{o.rtoCount}</b> : "0"}</td>
            <td><div className="ad-tools">
              {!o.restocked && o.issue === "ndr" && <><Button size="sm" variant="outline" disabled={!!busy || o.contacted} onClick={() => act(o, "contacted")}>{o.contacted ? "Customer reached" : "Customer reached, reattempt"}</Button><Button size="sm" variant="outline" disabled={!!busy} onClick={() => act(o, "cancel")}>Cancel and restock</Button></>}
              {!o.restocked && o.issue !== "ndr" && <Button size="sm" disabled={!!busy} onClick={() => act(o, "received")}>Parcel received, restock</Button>}
              {o.method === "cod" && canEdit && !rules.blockPhones.includes(o.phone) && <Button size="sm" variant="ghost" disabled={!!busy} onClick={() => blockPhone(o)}>Stop COD for this phone</Button>}
            </div>{!o.restocked && o.issue === "ndr" && !o.contacted && <small>After you speak to them, ask Delhivery to reattempt in their panel.</small>}
              {o.method === "online" && o.restocked && <small>Paid online: refund it from Orders if needed.</small>}</td>
          </tr>)}</tbody></table></div>}
    </div>
    <form onSubmit={submit}>
      <div className="ad-panel ad-setlist"><h3>Cash on delivery rules</h3>
        <p style={{ marginTop: 0, color: "var(--ad-mute)" }}>Customers affected can still pay online. At checkout they are told cash on delivery is not available for this order.</p>
        <div className="ad-setrow"><label htmlFor="cr-auto"><b>Stop COD after repeated failed deliveries</b><small>Counts orders returned to you from the same phone or email</small></label><input id="cr-auto" type="checkbox" className="ad-switch" checked={rules.autoBlockOn} onChange={(e) => setRules({ ...rules, autoBlockOn: e.target.checked })} /></div>
        {rules.autoBlockOn && <div className="ad-setrow"><label htmlFor="cr-n"><b>Number of failed deliveries</b></label><input id="cr-n" className="ad-in" type="number" min={1} max={20} step={1} value={txt.after} onChange={(e) => setTxt({ ...txt, after: e.target.value })} /></div>}
        <div className="ad-setrow"><label htmlFor="cr-cap"><b>Largest COD order</b><small>In rupees. 0 means no limit</small></label><span className="ad-rs"><i>₹</i><input id="cr-cap" className="ad-in" type="number" min={0} step={1} value={txt.cap} onChange={(e) => setTxt({ ...txt, cap: e.target.value })} /></span></div>
        <div className="ad-setrow"><label htmlFor="cr-ph"><b>Blocked phone numbers</b><small>One per line</small></label><textarea id="cr-ph" className="ad-in" rows={4} value={txt.phones} onChange={(e) => setTxt({ ...txt, phones: e.target.value })} /></div>
        <div className="ad-setrow"><label htmlFor="cr-em"><b>Blocked emails</b><small>One per line</small></label><textarea id="cr-em" className="ad-in" rows={3} value={txt.emails} onChange={(e) => setTxt({ ...txt, emails: e.target.value })} /></div>
        <div className="ad-setrow"><label htmlFor="cr-pin"><b>Pincodes with no COD</b><small>One per line, 6 digits</small></label><textarea id="cr-pin" className="ad-in" rows={3} value={txt.pins} onChange={(e) => setTxt({ ...txt, pins: e.target.value })} /></div>
      </div>
      <div className="ad-sticky"><button className="ad-btn pri" disabled={busy === "rules" || !canEdit}>{busy === "rules" ? "Saving…" : "Save rules"}</button></div>
    </form>
  </>;
}
