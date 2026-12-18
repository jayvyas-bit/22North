"use client";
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
  const [f, setF] = useState<Form | null>(null), [canEdit, setCan] = useState(true), [busy, setBusy] = useState(false);
  useEffect(() => { api("/api/admin/settings").then((r) => { if (r.ok) { setF(toForm(r.data.settings)); setCan(r.data.canEdit); } else say("Could not load settings.", true); }); }, [api, say]);
  if (!f) return <p className="ad-empty">Loading…</p>;
  const num = (v: string) => (v.trim() === "" ? NaN : Number(v));
  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!f) return;
    const body = { freeShippingRupees: num(f.free), codEnabled: f.codOn, codFeeRupees: num(f.codFee), codMaxRupees: num(f.codMax), zoneRupees: Object.fromEntries(Object.entries(f.zones).map(([k, v]) => [k, num(v)])) };
    setBusy(true); const r = await api("/api/admin/settings", { method: "PUT", body: JSON.stringify(body) }); setBusy(false);
    say(r.ok ? "Saved. The shop updates within a few minutes." : "Check the numbers. Use whole rupees, 0 or more.", !r.ok);
  }
  const money = (k: "free" | "codFee" | "codMax", id: string, label: string, hint?: string) => <div><label className="ad-lab" htmlFor={id}>{label}</label><input id={id} className="ad-in" type="number" min={0} step={1} required value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} />{hint && <small style={{ color: "var(--ad-mute)" }}>{hint}</small>}</div>;
  return <form onSubmit={save}>
    {!canEdit && <div className="ad-panel" style={{ marginBottom: 12 }}><p style={{ margin: 0 }}>The database is not connected, so these can be read but not saved.</p></div>}
    <div className="ad-panel"><h3>Free shipping</h3>
      <div className="ad-grid2">{money("free", "sh-free", "Orders of this many rupees or more ship free", "Judged on the basket before any discount code.")}</div></div>
    <div className="ad-panel" style={{ marginTop: 12 }}><h3>Delivery charge by zone, rupees</h3>
      <p style={{ margin: "0 0 8px", color: "var(--ad-mute)" }}>What the customer pays below the free-shipping amount. Prices include GST. The zone comes from the customer's pincode and your studio pincode.</p>
      <div className="ad-grid2">{ZONES.map(([k, name, hint]) => <div key={k}><label className="ad-lab" htmlFor={`sh-${k}`}>{name}</label><input id={`sh-${k}`} className="ad-in" type="number" min={0} step={1} required value={f.zones[k]} onChange={(e) => setF({ ...f, zones: { ...f.zones, [k]: e.target.value } })} /><small style={{ color: "var(--ad-mute)" }}>{hint}</small></div>)}</div></div>
    <div className="ad-panel" style={{ marginTop: 12 }}><h3>Cash on delivery</h3>
      <label className="ad-chk"><input type="checkbox" checked={f.codOn} onChange={(e) => setF({ ...f, codOn: e.target.checked })} />Offer cash on delivery at checkout</label>
      <div className="ad-grid2">{money("codFee", "sh-cf", "Extra fee, rupees")}{money("codMax", "sh-cm", "Largest order allowed, rupees", "0 means no limit.")}</div></div>
    <div className="ad-sticky"><button className="ad-btn pri" disabled={busy || !canEdit}>{busy ? "Saving…" : "Save changes"}</button></div>
    <p style={{ color: "var(--ad-mute)", fontSize: 13 }}>The Shipping and returns page still shows the wording written when the site was built. Update it if you change these.</p>
  </form>;
}
