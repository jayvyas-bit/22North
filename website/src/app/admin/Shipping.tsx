"use client";
import { Hint } from "./Icons";
import { useEffect, useState } from "react";
import type { Api } from "./AdminViews";
import type { ShopSettings } from "../../site/shop-settings";

type Say = (t: string, bad?: boolean) => void;
const ZONES: [keyof ShopSettings["zoneRupees"], string, string][] = [
  ["A", "Zone A", "Same city as the studio"], ["B", "Zone B", "Same state, or within about 300 km"], ["C", "Zone C", "Between two big cities"],
  ["D", "Zone D", "Rest of India"], ["E", "Zone E", "North-East, Jammu and Kashmir, the islands"],
];
type Form = { free: string; codOn: boolean; codFee: string; codMax: string; zones: Record<string, string> };
const toForm = (s: ShopSettings): Form => ({ free: String(s.freeShippingRupees), codOn: s.codEnabled, codFee: String(s.codFeeRupees), codMax: String(s.codMaxRupees), zones: Object.fromEntries(Object.entries(s.zoneRupees).map(([k, v]) => [k, String(v)])) });

export default function Shipping({ api, say }: { api: Api; say: Say }) {
  const [f, setF] = useState<Form | null>(null), [canEdit, setCan] = useState(true), [busy, setBusy] = useState(false), [failed, setFailed] = useState(false);
  useEffect(() => { api("/api/admin/settings").then((r) => { if (r.ok) { setF(toForm(r.data.settings)); setCan(r.data.canEdit); } else { setFailed(true); say("Could not load settings.", true); } }); }, [api, say]);
  if (!f) return failed ? <p className="ad-empty" role="alert">Could not load shipping settings. Refresh to try again.</p> : <p className="ad-empty" role="status">Loading…</p>;
  const num = (v: string) => (v.trim() === "" ? NaN : Number(v));
  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!f) return;
    const body = { freeShippingRupees: num(f.free), codEnabled: f.codOn, codFeeRupees: num(f.codFee), codMaxRupees: num(f.codMax), zoneRupees: Object.fromEntries(Object.entries(f.zones).map(([k, v]) => [k, num(v)])) };
    setBusy(true); const r = await api("/api/admin/settings", { method: "PUT", body: JSON.stringify(body) }); setBusy(false);
    say(r.ok ? "Saved. The shop updates within a few minutes." : "Check the numbers. Use whole rupees, 0 or more.", !r.ok);
  }
  const inp = (id: string, v: string, set: (x: string) => void) => <span className="ad-rs"><i>₹</i><input id={id} className="ad-in" type="number" inputMode="numeric" min={0} step={1} required value={v} onChange={(e) => set(e.target.value)} /></span>;
  const row = (id: string, label: string, hint: string | undefined, ctl: React.ReactNode) => <div className="ad-setrow" key={id}><label htmlFor={id}><b>{label}</b>{hint && <small>{hint}</small>}</label>{ctl}</div>;
  return <form onSubmit={save}>
    {!canEdit && <div className="ad-panel"><p style={{ margin: 0 }}>The database is not connected, so these can be read but not saved.</p></div>}
    <div className="ad-panel ad-setlist"><h3>Delivery charges</h3>
      {row("sh-free", "Free shipping from", "Basket total before any discount code", inp("sh-free", f.free, (x) => setF({ ...f, free: x })))}
      {ZONES.map(([k, name, hint]) => row(`sh-${k}`, name, hint, inp(`sh-${k}`, f.zones[k], (x) => setF({ ...f, zones: { ...f.zones, [k]: x } }))))}
      <Hint label="How zones work">Prices include GST. The zone comes from the customer's pincode and your studio pincode.</Hint></div>
    <div className="ad-panel ad-setlist"><h3>Cash on delivery</h3>
      <div className="ad-setrow"><label htmlFor="sh-on"><b>Offer cash on delivery</b><small>Shown at checkout</small></label><input id="sh-on" type="checkbox" className="ad-switch" checked={f.codOn} onChange={(e) => setF({ ...f, codOn: e.target.checked })} /></div>
      {row("sh-cf", "Extra fee", undefined, inp("sh-cf", f.codFee, (x) => setF({ ...f, codFee: x })))}
      {row("sh-cm", "Largest order allowed", "0 means no limit", inp("sh-cm", f.codMax, (x) => setF({ ...f, codMax: x })))}</div>
    <div className="ad-sticky"><button className="ad-btn pri" disabled={busy || !canEdit}>{busy ? "Saving…" : "Save changes"}</button></div>
    <Hint label="After you change these">The Shipping and returns page still shows the wording written when the site was built. Update it if you change these.</Hint>
  </form>;
}
