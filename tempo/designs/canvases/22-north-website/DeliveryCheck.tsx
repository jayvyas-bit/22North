"use client";
import { useEffect, useState, type RefObject } from "react";
import { DOTS_PATH, MAP_H, MAP_W, placeOf, project } from "./india-dots";

const fmt = (d: Date) => d.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" });
const addDays = (n: number) => { const d = new Date(); d.setDate(d.getDate() + n); return d; };
const KEY = "22n-pin";

export type Delivery = { pin: string; setPin: (v: string) => void; place: string | null; at: [number, number] | null; window: string | null; bad: boolean };

/** Pincode delivery estimate, shared by the buy column and the map. Placeholder window (3 to 7 days) until real courier rates are set. */
export function useDelivery(preview?: string): Delivery {
  const [pin, setPinState] = useState(preview ?? "");
  const [res, setRes] = useState<{ place: string; state?: string } | null>(preview ? { place: "Thane, Maharashtra", state: "Maharashtra" } : null);
  const setPin = (v: string) => { const p = v.replace(/\D/g, "").slice(0, 6); setPinState(p); if (!preview) try { localStorage.setItem(KEY, p); } catch {} };
  useEffect(() => { if (!preview) try { const s = localStorage.getItem(KEY); if (s && /^[1-9]\d{5}$/.test(s)) setPinState(s); } catch {} }, [preview]);
  useEffect(() => {
    if (preview) return;
    if (!/^[1-9]\d{5}$/.test(pin)) { setRes(null); return; }
    const ctl = new AbortController();
    fetch(`https://api.postalpincode.in/pincode/${pin}`, { signal: ctl.signal }).then((r) => r.json())
      .then((j) => { const o = j?.[0]?.PostOffice?.[0]; setRes(o ? { place: `${o.District}, ${o.State}`, state: o.State } : { place: "" }); })
      .catch((e) => { if (e?.name !== "AbortError") setRes({ place: "" }); });
    return () => ctl.abort();
  }, [pin, preview]);
  const ok = /^[1-9]\d{5}$/.test(pin) && res !== null;
  const found = ok && !!res!.place;
  return {
    pin, setPin,
    place: found ? res!.place : null,
    at: ok ? placeOf(pin, res!.state) : null,
    window: ok ? `${fmt(addDays(3))} to ${fmt(addDays(7))}` : null,
    bad: pin.length === 6 && res !== null && !res.place,
  };
}

/** The line under Add to cart: one quiet sentence, and a link to the map. */
export function DeliveryLine({ d, onOpen }: { d: Delivery; onOpen: () => void }) {
  return (
    <p className="pp-dlv" role="status">
      {d.place && d.window
        ? <>Delivery to {d.place}. Arrives {d.window}. <button type="button" onClick={onOpen}>Change</button></>
        : <>Want to know when it arrives? <button type="button" onClick={onOpen}>Check your pincode</button></>}
    </p>
  );
}

/** A slide in the sideways track: dotted India, a pincode field, and the date. */
export function DeliveryMap({ d, inputRef }: { d: Delivery; inputRef?: RefObject<HTMLInputElement | null> }) {
  const pt = d.at ? project(d.at[0], d.at[1]) : null;
  return (
    <section className="pp-map" id="pp-delivery" aria-labelledby="pp-mapt">
      <div className="pp-map-l">
        <h2 id="pp-mapt" className="pp-map-h">Where is it going?</h2>
        <label className="pp-map-f">
          <span>Pincode</span>
          <input ref={inputRef} inputMode="numeric" autoComplete="postal-code" maxLength={6} placeholder="400001" value={d.pin} onChange={(e) => d.setPin(e.target.value)} aria-describedby="pp-map-r" />
        </label>
        <div id="pp-map-r" className="pp-map-r" role="status" aria-live="polite">
          {d.place && d.window ? <><p className="pp-map-place">{d.place}</p><p className="pp-map-date">Arrives {d.window}.</p></>
            : d.bad ? <p className="pp-map-date">We could not find that pincode. Please check the six digits.</p>
            : <p className="pp-map-date">We deliver across India. Add your pincode for the date.</p>}
        </div>
      </div>
      <svg className="pp-map-svg" viewBox={`0 0 ${MAP_W} ${MAP_H}`} role="img" aria-label={d.place ? `Map of India with ${d.place} marked` : "Dotted map of India"}>
        <path className="pp-map-dots" d={DOTS_PATH} />
        {pt && <g key={d.pin} className="pp-map-pin"><circle cx={pt[0]} cy={pt[1]} r="14" className="ring" /><circle cx={pt[0]} cy={pt[1]} r="5.5" className="core" /></g>}
      </svg>
    </section>
  );
}

export default DeliveryLine;
