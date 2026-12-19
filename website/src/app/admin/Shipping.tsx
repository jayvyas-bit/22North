"use client";
import { useEffect, useMemo, useState } from "react";
import type { Api } from "./AdminViews";
import type { ShopSettings } from "../../site/shop-settings";
import { prepaidDiscountPaise } from "../../site/prepaid";
import { EmptyState, Field, FormSection, InlineStatus, SkeletonBar, useConfirm } from "./ui";
import { SaveBar } from "./settings/SaveBar";
import { Truck } from "lucide-react";

type Say = (t: string, bad?: boolean) => void;
const ZONES: [keyof ShopSettings["zoneRupees"], string, string][] = [
  ["A", "Zone A", "Same city as the studio"], ["B", "Zone B", "Same state, or within about 300 km"], ["C", "Zone C", "Between two big cities"],
  ["D", "Zone D", "Rest of India"], ["E", "Zone E", "North-East, Jammu and Kashmir, the islands"],
];
type Form = { free: string; codOn: boolean; codFee: string; codMax: string; firstMax: string; pKind: "off" | "flat" | "percent"; pVal: string; pCap: string; feePct: string; courier: string; zones: Record<string, string> };
const toForm = (s: ShopSettings): Form => ({ free: String(s.freeShippingRupees), codOn: s.codEnabled, codFee: String(s.codFeeRupees), codMax: String(s.codMaxRupees), firstMax: String(s.codFirstMaxRupees), pKind: s.prepaidKind, pVal: String(s.prepaidValue), pCap: String(s.prepaidCapRupees), feePct: String(s.gatewayFeePct), courier: String(s.courierCostRupees), zones: Object.fromEntries(Object.entries(s.zoneRupees).map(([k, v]) => [k, String(v)])) });
type Setup = { env: { name: string; ok: boolean }[] };

const num = (v: string) => (v.trim() === "" ? NaN : Number(v));
const valid = (v: string) => { const n = num(v); return Number.isInteger(n) && n >= 0; };
const BAD = "Type a whole number of rupees, 0 or more.";
const rs = (n: number) => "₹" + n.toLocaleString("en-IN");

/** A rupee box: the symbol sits inside the field, the number lines up on the right. */
const Money = ({ value, onChange, disabled, sym = "₹", step = 1, ...a }: { sym?: string; step?: number; value: string; onChange: (v: string) => void; disabled?: boolean; id?: string; "aria-describedby"?: string; "aria-invalid"?: boolean }) => (
  <span className="adx-money"><i aria-hidden="true">{sym}</i><input {...a} type="number" inputMode={step < 1 ? "decimal" : "numeric"} min={0} step={step} value={value} disabled={disabled} onChange={(e) => onChange(e.target.value)} /></span>
);

export default function Shipping({ api, say }: { api: Api; say: Say }) {
  const [f, setF] = useState<Form | null>(null), [saved, setSaved] = useState(""), [canEdit, setCan] = useState(true), [busy, setBusy] = useState(false), [failed, setFailed] = useState(false), [setup, setSetup] = useState<Setup | null>(null);
  const [tryBag, setTryBag] = useState("800"), [tryZone, setTryZone] = useState("D");
  const ask = useConfirm();
  useEffect(() => { api("/api/admin/settings").then((r) => { if (r.ok) { const x = toForm(r.data.settings); setF(x); setSaved(JSON.stringify(x)); setCan(r.data.canEdit); } else { setFailed(true); say("Could not load settings.", true); } }); }, [api, say]);
  useEffect(() => { api("/api/admin/setup").then((r) => { if (r.ok) setSetup(r.data); }); }, [api]);

  const dirty = !!f && JSON.stringify(f) !== saved;
  const bad = useMemo(() => {
    if (!f) return [] as string[];
    const out: string[] = [];
    if (!valid(f.free)) out.push("Free delivery level");
    ZONES.forEach(([k, n]) => { if (!valid(f.zones[k])) out.push(n); });
    if (!valid(f.codFee)) out.push("Cash on delivery fee");
    if (!valid(f.codMax)) out.push("Largest cash order");
    if (!valid(f.firstMax)) out.push("Largest first cash order");
    if (!valid(f.pVal) || (f.pKind === "percent" && num(f.pVal) > 30)) out.push("Online payment saving");
    if (!valid(f.pCap)) out.push("Largest online saving");
    if (!(num(f.feePct) >= 0 && num(f.feePct) <= 10)) out.push("Payment fee");
    if (!valid(f.courier)) out.push("Courier cost");
    return out;
  }, [f]);

  if (!f) return failed ? <EmptyState icon={Truck} title="Could not load shipping settings" hint="Press Refresh at the top to try again." /> : <div className="adx-set-sk" aria-busy="true" aria-label="Loading"><SkeletonBar h={220} /><SkeletonBar h={180} /></div>;

  async function save() {
    if (!f || bad.length) return;
    if (saved && JSON.parse(saved).codOn && !f.codOn && !ask("Turn off cash on delivery? From the next few minutes customers will only be able to pay online.")) return;
    const body = { freeShippingRupees: num(f.free), codEnabled: f.codOn, codFeeRupees: num(f.codFee), codMaxRupees: num(f.codMax), codFirstMaxRupees: num(f.firstMax), prepaidKind: f.pKind, prepaidValue: num(f.pVal), prepaidCapRupees: num(f.pCap), gatewayFeePct: num(f.feePct), courierCostRupees: num(f.courier), zoneRupees: Object.fromEntries(Object.entries(f.zones).map(([k, v]) => [k, num(v)])) };
    setBusy(true); const r = await api("/api/admin/settings", { method: "PUT", body: JSON.stringify(body) }); setBusy(false);
    if (r.ok) { setSaved(JSON.stringify(f)); say("Saved. Customers see the new charges within a few minutes."); } else say("Could not save. Check the numbers: whole rupees, 0 or more.", true);
  }
  const set = (p: Partial<Form>) => setF({ ...f, ...p });
  const err = (v: string) => (valid(v) ? undefined : BAD);

  // What the shop will show, worked out live from the form.
  const free = num(f.free), zonePrices = ZONES.map(([k]) => num(f.zones[k])).filter((n) => Number.isFinite(n));
  const lo = zonePrices.length ? Math.min(...zonePrices) : 0, hi = zonePrices.length ? Math.max(...zonePrices) : 0;
  const bag = Math.max(0, num(tryBag) || 0), zp = num(f.zones[tryZone]) || 0;
  const ship = Number.isFinite(free) && free > 0 && bag >= free ? 0 : zp;
  const maxCod = num(f.codMax), codFee = num(f.codFee) || 0;
  const codOk = f.codOn && (!Number.isFinite(maxCod) || maxCod === 0 || bag + ship <= maxCod);
  const pickup = setup?.env.find((e) => e.name === "DELHIVERY_PICKUP_PINCODE")?.ok, token = setup?.env.find((e) => e.name === "DELHIVERY_TOKEN")?.ok;

  return <div className="adx-split">
    <div className="adx-split-main">
      {!canEdit && <InlineStatus tone="warn" detail="You can read these settings, but they cannot be saved until the database is connected. See the Setup checklist.">The database is not connected</InlineStatus>}

      <div className="ad-panel"><FormSection title="Free delivery" description="Orders at or above this basket total ship free. Set 0 to charge every order.">
        <Field label="Free delivery from" hint="Counted on the basket total before any discount code." error={err(f.free)}><Money value={f.free} onChange={(v) => set({ free: v })} disabled={!canEdit} /></Field>
      </FormSection></div>

      <div className="ad-panel"><FormSection title="Delivery charges by area" description="Below the free-delivery level, the charge depends on where the parcel goes. The area comes from the customer's pincode and your studio pincode. Prices include GST. Set 0 to deliver to an area free.">
        <div className="adx-zones">{ZONES.map(([k, name, hint]) => <Field key={k} label={name} hint={hint} error={err(f.zones[k])}><Money value={f.zones[k]} onChange={(v) => set({ zones: { ...f.zones, [k]: v } })} disabled={!canEdit} /></Field>)}</div>
        {setup && !pickup && <InlineStatus tone="info" detail="Without your studio pincode every order is charged as Zone D. Add DELHIVERY_PICKUP_PINCODE in Vercel (see Setup checklist).">Areas are not worked out yet</InlineStatus>}
      </FormSection></div>

      <div className="ad-panel"><FormSection title="Cash on delivery" description="Let customers pay the courier when the parcel arrives.">
        <label className="adx-toggle"><span><b>Offer cash on delivery</b><small>{f.codOn ? "Shown at checkout for orders within the limit below." : "Off. Customers can only pay online."}</small></span><input type="checkbox" className="ad-switch" checked={f.codOn} disabled={!canEdit} onChange={(e) => set({ codOn: e.target.checked })} /></label>
        <div className={"adx-fsec-body c2" + (f.codOn ? "" : " off")}>
          <Field label="Extra fee" hint="Added to the order for the courier's cash handling. 0 for no fee." error={err(f.codFee)}><Money value={f.codFee} onChange={(v) => set({ codFee: v })} disabled={!canEdit || !f.codOn} /></Field>
          <Field label="Largest order allowed" hint="Bigger orders must be paid online. 0 means no limit." error={err(f.codMax)}><Money value={f.codMax} onChange={(v) => set({ codMax: v })} disabled={!canEdit || !f.codOn} /></Field>
          <Field label="Largest first order" hint="For a customer with no delivered order yet. Cash orders that never arrive cost you the most here. Try ₹1,500. 0 means no separate limit." error={err(f.firstMax)}><Money value={f.firstMax} onChange={(v) => set({ firstMax: v })} disabled={!canEdit || !f.codOn} /></Field>
        </div>
      </FormSection></div>

      <div className="ad-panel"><FormSection title="Pay online and save" description="A small saving for paying online. Parcels paid for in advance are rarely sent back, and a cash parcel that is refused costs you the delivery both ways. It does not apply together with a discount code or North Rituals.">
        <div className="adx-fsec-body c2">
          <Field label="Saving type"><select value={f.pKind} disabled={!canEdit} onChange={(e) => set({ pKind: e.target.value as Form["pKind"] })}><option value="off">None</option><option value="flat">A fixed amount</option><option value="percent">A percentage</option></select></Field>
          <Field label={f.pKind === "percent" ? "Percent off (30 at most)" : "Amount off"} hint={f.pKind === "off" ? "Choose a type first." : "Taken off the goods, not the delivery."} error={f.pKind !== "off" && (!valid(f.pVal) || (f.pKind === "percent" && num(f.pVal) > 30)) ? "Type a whole number" + (f.pKind === "percent" ? " from 0 to 30." : ", 0 or more.") : undefined}><Money sym={f.pKind === "percent" ? "%" : "₹"} value={f.pVal} onChange={(v) => set({ pVal: v })} disabled={!canEdit || f.pKind === "off"} /></Field>
          {f.pKind === "percent" && <Field label="Most it can take off" hint="0 means no limit." error={err(f.pCap)}><Money value={f.pCap} onChange={(v) => set({ pCap: v })} disabled={!canEdit} /></Field>}
        </div>
      </FormSection></div>

      <div className="ad-panel"><FormSection title="Cost estimates" description="Used only on the Reports screen, to show what each order really cost you. Nothing here changes what customers pay.">
        <div className="adx-fsec-body c2">
          <Field label="Payment fee" hint="Razorpay takes 2% plus 18% GST, 2.36% in all, and does not give it back on a refund. Check your own rate." error={num(f.feePct) >= 0 && num(f.feePct) <= 10 ? undefined : "Type a number from 0 to 10."}><Money sym="%" step={0.01} value={f.feePct} onChange={(v) => set({ feePct: v })} disabled={!canEdit} /></Field>
          <Field label="Courier cost per parcel" hint="What the courier charges you for one parcel. Used until the real charge is stored." error={err(f.courier)}><Money value={f.courier} onChange={(v) => set({ courier: v })} disabled={!canEdit} /></Field>
        </div>
      </FormSection></div>

      <div className="ad-panel"><FormSection title="Courier" description="Who carries the parcels. Booking a shipment from an order needs the courier connected.">
        {!setup ? <SkeletonBar h={44} /> : token ? <InlineStatus tone="ok" detail="Press Ship on an order to book it and get the tracking number.">Delhivery is connected</InlineStatus> : <InlineStatus tone="info" detail="You can still ship by hand and type a tracking number on the order. To book from here, add DELHIVERY_TOKEN in Vercel (see Setup checklist).">Delhivery is not connected yet</InlineStatus>}
      </FormSection></div>
    </div>

    <aside className="adx-split-side" aria-label="What a customer sees">
      <div className="adx-preview">
        <h2>What a customer sees</h2>
        <ul className="adx-lines">
          <li>{!Number.isFinite(free) ? "Free delivery level is not set." : free > 0 ? <>Free delivery on orders of <b>{rs(free)}</b> or more.</> : <>Every order is charged for delivery.</>}</li>
          <li>{lo === hi ? <>Otherwise delivery is <b>{lo === 0 ? "free" : rs(lo)}</b>.</> : <>Below that, delivery is <b>{lo === 0 ? "free" : rs(lo)} to {rs(hi)}</b> depending on the pincode.</>}</li>
          <li>{f.codOn ? <>Cash on delivery for <b>{Number.isFinite(maxCod) && maxCod > 0 ? `orders up to ${rs(maxCod)}` : "any order size"}</b>{codFee > 0 ? <>, with a <b>{rs(codFee)}</b> fee.</> : <>, no extra fee.</>}{num(f.firstMax) > 0 ? <> First orders: up to <b>{rs(num(f.firstMax))}</b>.</> : null}</> : <>Cash on delivery is <b>not offered</b>. Everyone pays online.</>}</li>
          {f.pKind !== "off" && num(f.pVal) > 0 && <li>Pay online and save <b>{rs(prepaidDiscountPaise({ prepaidKind: f.pKind, prepaidValue: num(f.pVal) || 0, prepaidCapRupees: num(f.pCap) || 0 }, bag * 100) / 100)}</b> on a basket of {rs(bag)}.</li>}
        </ul>
        <div className="adx-try">
          <h3>Try an order</h3>
          <div className="adx-try-in">
            <Field label="Basket total"><Money value={tryBag} onChange={setTryBag} /></Field>
            <Field label="Area"><select value={tryZone} onChange={(e) => setTryZone(e.target.value)}>{ZONES.map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></Field>
          </div>
          <dl className="adx-sum">
            <div><dt>Basket</dt><dd>{rs(bag)}</dd></div>
            <div><dt>Delivery</dt><dd>{ship === 0 ? "Free" : rs(ship)}</dd></div>
            <div className={codOk ? "" : "mute"}><dt>Cash on delivery fee</dt><dd>{codOk ? (codFee ? rs(codFee) : "None") : "Not available"}</dd></div>
            <div className="tot"><dt>{codOk ? "Customer pays (online)" : "Customer pays"}</dt><dd>{rs(bag + ship)}</dd></div>
            {codOk && <div className="tot"><dt>Customer pays (cash)</dt><dd>{rs(bag + ship + codFee)}</dd></div>}
          </dl>
        </div>
        <p className="adx-fine">The Shipping and returns page keeps the wording written when the site was built. If it quotes these numbers, update it under Site content, Pages.</p>
      </div>
    </aside>

    <div className="adx-split-foot"><SaveBar dirty={dirty} busy={busy} canEdit={canEdit} problems={bad.length ? `Check: ${bad.join(", ")}.` : undefined} onSave={save} onDiscard={() => setF(JSON.parse(saved))} note="Changes reach the shop within a few minutes." /></div>
  </div>;
}
