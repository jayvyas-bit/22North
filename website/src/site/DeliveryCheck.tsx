"use client";
import { useEffect, useState } from "react";

const fmt = (d: Date) => d.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
const range = (a: Date, b: Date) => (a.getMonth() === b.getMonth() ? `${a.getDate()} to ${fmt(b)}` : `${fmt(a)} to ${fmt(b)}`);
/** Counts working days (Monday to Friday) from today. The same words as the shipping policy: dispatch takes 2 to 3 working days, then delivery 3 to 7. */
const addWorkingDays = (n: number) => { const d = new Date(); while (n > 0) { d.setDate(d.getDate() + 1); if (d.getDay() !== 0 && d.getDay() !== 6) n--; } return d; };

function Rider() {
  return (
    <svg className="pp-rider" viewBox="0 0 40 24" aria-hidden="true">
      <g className="pp-wh" style={{ transformOrigin: "8px 17px" }}><circle cx="8" cy="17" r="5" /><path d="M8 12v10M3 17h10" /></g>
      <g className="pp-wh" style={{ transformOrigin: "32px 17px" }}><circle cx="32" cy="17" r="5" /><path d="M32 12v10M27 17h10" /></g>
      <path d="M8 17l6-8h8l10 8M14 9l5 8h-11M22 9l-1-3h4" />
      <rect x="2" y="4" width="8" height="6" rx="1" />
      <path d="M15 9l3-4 4 1.5M22 6.5l3 0" /><circle cx="18" cy="2.4" r="2" />
    </svg>
  );
}

/** Pincode delivery estimate: 2 to 3 working days to dispatch plus 3 to 7 working days in transit, so 5 to 10 working days from today. Placeholder until real courier rates are set. */
export default function DeliveryCheck({ preview }: { preview?: string }) {
  const [pin, setPin] = useState(preview ?? "");
  const [touched, setTouched] = useState(false);
  const [res, setRes] = useState<{ place: string; missing?: boolean } | null>(preview ? { place: "Mumbai, Maharashtra" } : null);
  // Remember the pincode so checkout can prefill it, and so the shopper does not retype it on the next product.
  useEffect(() => { if (!preview) try { const v = localStorage.getItem("22n-pin"); if (v && /^[1-9]\d{5}$/.test(v)) setPin(v); } catch {} }, [preview]);
  useEffect(() => { if (!preview && /^[1-9]\d{5}$/.test(pin)) try { localStorage.setItem("22n-pin", pin); } catch {} }, [pin, preview]);
  useEffect(() => {
    if (preview || !/^[1-9]\d{5}$/.test(pin)) { if (!preview) setRes(null); return; }
    const ctl = new AbortController();
    fetch(`/api/pincode?pin=${pin}`, { signal: ctl.signal }).then((r) => { if (!r.ok) throw new Error("lookup unavailable"); return r.json(); })
      .then((j) => { const o = j?.[0]?.PostOffice?.[0]; setRes(o ? { place: `${o.District}, ${o.State}` } : { place: "", missing: true }); })
      .catch((e) => { if (e?.name !== "AbortError") setRes({ place: "" }); });
    return () => ctl.abort();
  }, [pin, preview]);
  // "missing" means the postal service answered and has no such pincode. If it could not be reached at all we still show the usual window.
  const ok = res !== null && !res.missing;
  const checking = !preview && res === null && /^[1-9]\d{5}$/.test(pin);
  const bad = !preview && touched && pin.length > 0 && !/^[1-9]\d{5}$/.test(pin);
  return (
    <div className="pp-dlv">
      <label htmlFor="pp-dlv-pin">Delivery</label>
      <div className={`pp-dlv-box${ok ? " ok" : ""}${checking ? " go" : ""}${bad || res?.missing ? " no" : ""}`} aria-busy={checking || undefined}>
        <input id="pp-dlv-pin" inputMode="numeric" maxLength={6} placeholder="Enter your pincode" autoComplete="postal-code" value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 6))} onBlur={() => setTouched(true)} onKeyDown={(e) => { if (e.key === "Enter") setTouched(true); }} aria-invalid={bad || undefined} aria-describedby={bad ? "pp-dlv-err" : undefined} />
        <svg key={ok ? "t" : "a"} className={ok ? "pp-dlv-tick" : undefined} viewBox="0 0 24 24" aria-hidden="true">{ok ? <path d="M5 12.5l4.5 4.5L19 7.5" /> : <path d="M5 12h14M13 6l6 6-6 6" />}</svg>
      </div>
      {(checking || ok) && <div className="pp-route" key={ok ? "done" : "wait"} data-done={ok || undefined} aria-hidden="true"><i /><span /><svg className="pp-pin" viewBox="0 0 24 24"><path d="M12 21s-6-5.6-6-11a6 6 0 0 1 12 0c0 5.400-6 11-6 11z" /><circle cx="12" cy="10" r="2" /></svg><Rider /></div>}
      {bad && <p id="pp-dlv-err" role="alert" className="pp-dlv-err">Enter a valid 6-digit pincode.</p>}
      {res?.missing && <p role="status" className="pp-dlv-err">We could not find that pincode. Check the six digits.</p>}
      {res && !res.missing && <p key={pin} className="pp-dlv-res" role="status">Estimated arrival {range(addWorkingDays(5), addWorkingDays(10))}{res.place ? <span>in {res.place.split(",")[0]}</span> : null}</p>}
    </div>
  );
}
