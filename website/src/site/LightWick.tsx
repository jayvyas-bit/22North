"use client";
import { useEffect, useRef, useState } from "react";

const HOLD_MS = 1100;

/** A candle you light by pressing and holding. Keyboard: hold Enter or Space. Reduced motion: one click lights it. */
export default function LightWick({ lit: startLit = false }: { lit?: boolean }) {
  const [lit, setLit] = useState(startLit);
  const [p, setP] = useState(0);
  const raf = useRef(0), t0 = useRef(0);
  const reduce = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const stop = () => { cancelAnimationFrame(raf.current); t0.current = 0; setP((v) => (lit ? 1 : 0 * v)); };
  const tick = (now: number) => {
    if (!t0.current) t0.current = now;
    const v = Math.min(1, (now - t0.current) / HOLD_MS);
    setP(v);
    if (v >= 1) { setLit(true); return; }
    raf.current = requestAnimationFrame(tick);
  };
  const start = () => { if (lit) return; if (reduce()) { setLit(true); setP(1); return; } t0.current = 0; raf.current = requestAnimationFrame(tick); };
  useEffect(() => () => cancelAnimationFrame(raf.current), []);
  const glow = lit ? 1 : p;
  return (
    <div className="cx-wick" style={{ ["--glow" as string]: glow }}>
      <svg viewBox="0 0 120 200" aria-hidden="true">
        <ellipse className="cx-wick-halo" cx="60" cy="60" rx="58" ry="58" />
        <g className="cx-wick-flame" style={{ opacity: glow, transform: `scale(${0.4 + 0.6 * glow})`, transformOrigin: "60px 100px" }}>
          <path d="M60 20C72 44 84 58 84 78a24 24 0 0 1-48 0C36 60 50 48 60 20z" fill="#FCB414" />
          <path d="M60 56c7 10 12 17 12 25a12 12 0 0 1-24 0c0-8 7-13 12-25z" fill="#F9F4E8" opacity=".9" />
        </g>
        <line x1="60" y1="100" x2="60" y2="118" stroke="#F3E9D6" strokeWidth="2.5" strokeLinecap="round" />
        <rect x="26" y="118" width="68" height="70" rx="4" fill="#40332B" stroke="#F3E9D6" strokeOpacity=".35" />
      </svg>
      <button type="button" className="cx-btn ghost cx-wick-btn" aria-live="polite" aria-pressed={lit}
        onPointerDown={start} onPointerUp={stop} onPointerLeave={stop} onPointerCancel={stop}
        onKeyDown={(e) => { if ((e.key === "Enter" || e.key === " ") && !e.repeat) { e.preventDefault(); start(); } }}
        onKeyUp={(e) => { if (e.key === "Enter" || e.key === " ") stop(); }}>
        {lit ? "Lit. Enjoy the evening." : "Press and hold to light"}
      </button>
    </div>
  );
}
