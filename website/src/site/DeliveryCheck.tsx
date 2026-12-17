"use client";
import { useEffect, useState } from "react";

const fmt = (d: Date) => d.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" });
const addDays = (n: number) => { const d = new Date(); d.setDate(d.getDate() + n); return d; };

/** Pincode delivery estimate. Placeholder window (3 to 7 days) until real courier rates are set. */
export default function DeliveryCheck({ preview }: { preview?: string }) {
  const [pin, setPin] = useState(preview ?? "");
  const [res, setRes] = useState<{ place: string } | null>(preview ? { place: "Mumbai, Maharashtra" } : null);
  useEffect(() => {
    if (preview || !/^[1-9]\d{5}$/.test(pin)) { if (!preview) setRes(null); return; }
    const ctl = new AbortController();
    fetch(`https://api.postalpincode.in/pincode/${pin}`, { signal: ctl.signal }).then((r) => r.json())
      .then((j) => { const o = j?.[0]?.PostOffice?.[0]; setRes({ place: o ? `${o.District}, ${o.State}` : "" }); })
      .catch((e) => { if (e?.name !== "AbortError") setRes({ place: "" }); });
    return () => ctl.abort();
  }, [pin, preview]);
  return (
    <div className="pp-dlv">
      <label htmlFor="pp-dlv-pin">Delivery to</label>
      <input id="pp-dlv-pin" inputMode="numeric" maxLength={6} placeholder="Enter pincode" autoComplete="postal-code" value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))} />
      {res && <p role="status">{res.place ? `${res.place}: ` : ""}arrives {fmt(addDays(3))} to {fmt(addDays(7))}.</p>}
    </div>
  );
}
