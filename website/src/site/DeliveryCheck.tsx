"use client";
import { useEffect, useRef, useState, type RefObject } from "react";
import { DOTS, LINE_22, MAP_H, MAP_W, ORIGIN, placeOf, project } from "./india-dots";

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

const FREE_AT = 599;

/** The dotted map, drawn on a canvas so each dot can react: rises in on arrival, lifts near the cursor, and lights up along the parcel's route. */
function DotMap({ at, label }: { at: [number, number] | null; label: string }) {
  const cv = useRef<HTMLCanvasElement>(null);
  const st = useRef({ at: null as [number, number] | null, t0: 0, route: -1, mx: -1e4, my: -1e4, seen: false, arrive: 0, kick: () => {} });
  useEffect(() => {
    const c = cv.current!, ctx = c.getContext("2d")!, S = st.current;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let k = 1, raf = 0, ink = [36, 28, 23], ember = [224, 160, 16];
    const parse = (v: string) => (v.match(/[\d.]+/g) ?? []).slice(0, 3).map(Number);
    const size = () => {
      const r = c.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1);
      k = r.width / MAP_W; c.width = Math.round(r.width * dpr); c.height = Math.round(r.height * dpr);
      ctx.setTransform(dpr * k, 0, 0, dpr * k, 0, 0);
      const col = parse(getComputedStyle(c).color); if (col.length === 3) ink = col;
    };
    const route = (u: number): [number, number] => {
      const to = S.at!, mx = (ORIGIN[0] + to[0]) / 2, my = Math.min(ORIGIN[1], to[1]) - 120 - Math.abs(to[0] - ORIGIN[0]) * 0.12;
      const a = (1 - u) * (1 - u), b = 2 * (1 - u) * u, d = u * u;
      return [a * ORIGIN[0] + b * mx + d * to[0], a * ORIGIN[1] + b * my + d * to[1]];
    };
    const ROUTE_MS = 1500, ARRIVE_MS = 1800;
    const draw = (now: number) => {
      raf = 0;
      ctx.clearRect(0, 0, MAP_W, MAP_H);
      const arriveT = reduce ? 1 : Math.min(1, (now - S.arrive) / ARRIVE_MS);
      const u = S.at ? (reduce ? 1 : Math.min(1, (now - S.t0) / ROUTE_MS)) : -1;
      const head = u >= 0 ? route(u) : null;
      let busy = arriveT < 1 || (u >= 0 && u < 1) || S.mx > -1e3;
      // 22° N, the brand's own line
      ctx.strokeStyle = `rgba(${ink},.22)`; ctx.lineWidth = 1; ctx.setLineDash([2, 7]);
      ctx.beginPath(); ctx.moveTo(0, LINE_22); ctx.lineTo(MAP_W * Math.min(1, arriveT * 1.4), LINE_22); ctx.stroke(); ctx.setLineDash([]);
      for (let i = 0; i < DOTS.length; i++) {
        const [x, y] = DOTS[i];
        // rise in from the south
        const delay = (y / MAP_H); const a = reduce ? 1 : Math.max(0, Math.min(1, (arriveT - (1 - delay) * 0.55) / 0.45));
        if (a <= 0) continue;
        let r = 2.1, w = 0.42 * a, warm = 0;
        const dx = x - S.mx, dy = y - S.my, dd = dx * dx + dy * dy;
        if (dd < 8100) { const f = 1 - Math.sqrt(dd) / 90; r += 2.2 * f * f; w += 0.5 * f * f; }
        if (head) {
          // dots near the parcel's route catch light, then cool
          for (let j = 0; j <= 12; j++) {
            const q = route(Math.max(0, u - j * 0.035)), ex = x - q[0], ey = y - q[1], e2 = ex * ex + ey * ey;
            if (e2 < 700) { const f = (1 - e2 / 700) * (1 - j / 13); if (f > warm) warm = f; }
          }
          r += warm * 1.6;
        }
        const col = warm > 0 ? ink.map((v, n) => Math.round(v + (ember[n] - v) * Math.min(1, warm * 1.4))) : ink;
        ctx.fillStyle = `rgba(${col},${Math.min(1, w + warm * 0.5)})`;
        ctx.beginPath(); ctx.arc(x, y, r, 0, 6.2832); ctx.fill();
      }
      if (S.at && u >= 0) {
        // the thread: a fine dotted line from the 22° N point to the doorstep
        ctx.fillStyle = `rgba(${ink},.8)`;
        const n = Math.floor(u * 46);
        for (let i = 0; i <= n; i++) { const q = route(i / 46); ctx.beginPath(); ctx.arc(q[0], q[1], 1.6, 0, 6.2832); ctx.fill(); }
        ctx.beginPath(); ctx.arc(ORIGIN[0], ORIGIN[1], 4, 0, 6.2832); ctx.fill();
        if (u >= 1) {
          const p = Math.min(1, (now - S.t0 - ROUTE_MS) / 500);
          ctx.fillStyle = `rgba(${ink},${p})`; ctx.beginPath(); ctx.arc(S.at[0], S.at[1], 5.5 + (1 - p) * 4, 0, 6.2832); ctx.fill();
          ctx.strokeStyle = `rgba(${ink},${0.7 * p})`; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(S.at[0], S.at[1], 14, 0, 6.2832); ctx.stroke();
          if (p < 1) busy = true;
        }
      }
      if (busy && !reduce) raf = requestAnimationFrame(draw);
    };
    S.kick = () => { if (!raf) raf = requestAnimationFrame(draw); };
    size(); S.arrive = reduce ? 0 : -1e9;
    const ro = new ResizeObserver(() => { size(); S.kick(); }); ro.observe(c);
    // play the arrival once, when the slide first comes into view
    const io = new IntersectionObserver((es) => { if (es[0].isIntersecting && !S.seen) { S.seen = true; S.arrive = performance.now(); S.kick(); } }, { threshold: 0.35 });
    if (reduce) { S.seen = true; S.kick(); } else { S.arrive = 1e15; io.observe(c); }
    const mv = (e: PointerEvent) => { const r = c.getBoundingClientRect(); S.mx = (e.clientX - r.left) / k; S.my = (e.clientY - r.top) / k; S.kick(); };
    const lv = () => { S.mx = S.my = -1e4; S.kick(); };
    c.addEventListener("pointermove", mv); c.addEventListener("pointerleave", lv);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); c.removeEventListener("pointermove", mv); c.removeEventListener("pointerleave", lv); };
  }, []);
  useEffect(() => { const S = st.current; S.at = at; S.t0 = performance.now(); S.kick(); }, [at]);
  return <canvas ref={cv} className="pp-map-svg" style={{ aspectRatio: `${MAP_W} / ${MAP_H}` }} role="img" aria-label={label} />;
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
          {d.place && d.window ? <p key={d.pin} className="pp-map-got"><span className="pp-map-place">{d.place}</span><span className="pp-map-date">Arrives {d.window}.</span></p>
            : d.bad ? <p className="pp-map-date">We could not find that pincode. Please check the six digits.</p>
            : <p className="pp-map-date">We deliver across India. Add your pincode for the date.</p>}
        </div>
        <dl className="pp-map-terms">
          <div><dt>Delivery</dt><dd>₹49, free over ₹{FREE_AT}</dd></div>
          <div><dt>Cash on delivery</dt><dd>Adds ₹40</dd></div>
          <div><dt>Where</dt><dd>All of India</dd></div>
        </dl>
      </div>
      <DotMap at={pt} label={d.place ? `Map of India with ${d.place} marked` : "Dotted map of India"} />
    </section>
  );
}

export default DeliveryLine;
