"use client";
import { useEffect, useRef } from "react";
import "./Ribbon.css";

const CURVE = "M-43 293C180 174 464 116 713 91C935 68 1166 75 1437 105";
const WORDS = ["Hand-poured in India", "Burns 30 hours", "Slow, clean fragrance"];
const LINE = WORDS.map((w) => w + "   •   ").join("").repeat(16);

/* A curved band under the hero. It draws itself in once, from right to left, when it comes into view; the words keep drifting along it and speed up as you scroll. */
export default function Ribbon() {
  const root = useRef<HTMLElement>(null);
  const band = useRef<SVGPathElement>(null);
  const mask = useRef<SVGPathElement>(null);
  const tp = useRef<SVGTextPathElement>(null);

  useEffect(() => {
    const el = root.current, b = band.current, m = mask.current, t = tp.current;
    if (!el || !b || !m || !t) return;
    const len = b.getTotalLength();
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let raf = 0;
    const set = (draw: number, shift: number) => {
      const dash = `${len * draw}px, ${len}px`;
      const off = `${-len * (1 - draw)}px`;
      b.style.strokeDasharray = dash; m.style.strokeDasharray = dash;
      b.style.strokeDashoffset = off; m.style.strokeDashoffset = off;
      t.setAttribute("startOffset", String(-1500 + shift));
    };
    let drift = 0, last = 0, loopRaf = 0, draw = calm ? 1 : 0, started = calm, t0 = 0, drawRaf = 0;
    const paint = () => {
      const r = el.getBoundingClientRect();
      set(draw, calm ? 0 : -(innerHeight - r.top) * 0.48 - drift);
    };
    const grow = (now: number) => {
      t0 ||= now;
      const p = Math.min(1, (now - t0) / 1600);
      draw = 1 - Math.pow(2, -10 * p) * (1 - p);
      paint();
      drawRaf = p < 1 ? requestAnimationFrame(grow) : 0;
    };
    const tick = () => {
      raf = 0;
      if (!started && el.getBoundingClientRect().top < innerHeight * 0.9) { started = true; drawRaf = requestAnimationFrame(grow); }
      paint();
    };
    const loop = (now: number) => {
      const dt = last ? Math.min(now - last, 64) : 0; last = now;
      if (started) { drift += dt * 0.045; paint(); }
      loopRaf = requestAnimationFrame(loop);
    };
    if (!calm) loopRaf = requestAnimationFrame(loop);
    const on = () => { if (!raf) raf = requestAnimationFrame(tick); };
    tick();
    addEventListener("scroll", on, { passive: true }); addEventListener("resize", on);
    return () => { removeEventListener("scroll", on); removeEventListener("resize", on); if (raf) cancelAnimationFrame(raf); if (drawRaf) cancelAnimationFrame(drawRaf); if (loopRaf) cancelAnimationFrame(loopRaf); };
  }, []);

  return (
    <section ref={root} className="rb" aria-label="Hand-poured in India. Burns 30 hours. Slow, clean fragrance.">
      <svg viewBox="0 0 1440 370" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
        <defs>
          <path id="rb-curve" d={`${CURVE} L5000 507`} fill="none" />
          <linearGradient id="rb-fade" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="1440" y2="0">
            <stop offset="0" stopColor="#000" /><stop offset="0.09" stopColor="#fff" /><stop offset="0.91" stopColor="#fff" /><stop offset="1" stopColor="#000" />
          </linearGradient>
          <mask id="rb-edge" maskUnits="userSpaceOnUse" x="-100" y="-100" width="1700" height="600"><rect x="0" y="-100" width="1440" height="600" fill="url(#rb-fade)" /></mask>
          <mask id="rb-mask" maskUnits="userSpaceOnUse" x="-100" y="-100" width="1700" height="600">
            <path ref={mask} d={CURVE} stroke="#fff" strokeWidth="154" strokeLinecap="round" fill="none" />
          </mask>
        </defs>
        <path ref={band} className="rb-band" d={CURVE} strokeWidth="154" strokeLinecap="round" fill="none" />
        <g mask="url(#rb-mask)"><g mask="url(#rb-edge)"><text className="rb-text" fontSize="64" dominantBaseline="central"><textPath ref={tp} href="#rb-curve" startOffset="-1500">{LINE}</textPath></text></g></g>
      </svg>
    </section>
  );
}
