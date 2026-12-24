"use client";
import { useEffect, useRef } from "react";
import "./AboutScrub.css";

const TEXT = "We are Jay, Aishwarya and Khushi. Every scent starts in our own rooms. We burn it, live with it, and change it until it is right. Then we make it by hand, in small batches, in India. 22°\u00a0North is the light we think of while we work.";
const PILLS = ["Ingredients we can name", "Made by hand", "Small batches"];
/* Timeline in "scroll percent" units, same shape as the reference: letters light up one after another, each settling in two beats; pills pop in at 35, 72 and 96. */
const SPAN = 85, TOTAL = 102;
const out1 = (t: number) => 1 - (1 - t) * (1 - t);
const inOut1 = (t: number) => (t < 0.5 ? 2 * t * t : 1 - 2 * (1 - t) * (1 - t));
const backOut = (t: number) => 1 + 3 * Math.pow(t - 1, 3) + 2 * Math.pow(t - 1, 2);
const clamp = (v: number) => Math.min(1, Math.max(0, v));

/* Pinned paragraph: the section sticks to the screen while scrolling lights up the sentence letter by letter (orange, then ink), and three tags pop in. Static and fully lit with reduced motion. */
export default function AboutScrub() {
  const root = useRef<HTMLElement>(null);
  const para = useRef<HTMLParagraphElement>(null);
  const pills = useRef<(HTMLSpanElement | null)[]>([]);

  useEffect(() => {
    const el = root.current, p = para.current;
    if (!el || !p) return;
    const chars = Array.from(p.querySelectorAll<HTMLElement>(".ab-ch"));
    const tilt = chars.map(() => (Math.random() * 8 - 4));
    const tags = pills.current.filter(Boolean) as HTMLElement[];
    const rot = [-4, 5, -4.5];
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let ink = [36, 28, 23], raf = 0, last = -1;
    const readInk = () => {
      const m = getComputedStyle(el).color.match(/[\d.]+/g);
      if (m) ink = [+m[0], +m[1], +m[2]];
    };
    const pin = () => (innerWidth < 480 ? 1150 : innerWidth < 992 ? 1550 : 2200);
    const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
    const render = (prog: number) => {
      const time = prog * TOTAL, n = chars.length;
      chars.forEach((c, i) => {
        const s = (i / n) * SPAN;
        const a = out1(clamp((time - s) / 3.5)), b = inOut1(clamp((time - s - 3.5) / 3.5));
        let r, g, bl, al;
        if (b > 0) { r = lerp(255, ink[0], b); g = lerp(84, ink[1], b); bl = lerp(0, ink[2], b); al = 1; }
        else { r = lerp(ink[0], 255, a); g = lerp(ink[1], 84, a); bl = lerp(ink[2], 0, a); al = lerp(0.3, 1, a); }
        c.style.color = `rgba(${r | 0},${g | 0},${bl | 0},${al})`;
        const sc = lerp(1, 1.06, a) - 0.06 * b, rt = tilt[i] * (a - b);
        c.style.transform = `scale(${sc.toFixed(3)}) rotate(${rt.toFixed(2)}deg)`;
        const th = Math.max(0, a - b) * 0.35;
        c.style.textShadow = th > 0.02 ? `${th.toFixed(2)}px ${th.toFixed(2)}px 0 #FF5400, -${th.toFixed(2)}px -${th.toFixed(2)}px 0 #FF5400, ${th.toFixed(2)}px -${th.toFixed(2)}px 0 #FF5400, -${th.toFixed(2)}px ${th.toFixed(2)}px 0 #FF5400` : "none";
      });
      tags.forEach((t, i) => {
        const at = [35, 72, 96][i], k = clamp((time - at) / 6), e = backOut(k);
        t.style.opacity = String(clamp(k * 10));
        t.style.transform = `translateY(${(24 * (1 - e)).toFixed(1)}px) scale(${(0.6 + 0.4 * e).toFixed(3)}) rotate(${rot[i]}deg)`;
      });
    };
    const frame = () => {
      raf = 0;
      const r = el.getBoundingClientRect();
      const prog = clamp(-r.top / pin());
      if (prog !== last) { last = prog; render(prog); }
    };
    const on = () => { if (!raf) raf = requestAnimationFrame(frame); };
    readInk();
    if (calm) { render(1); } else { el.style.setProperty("--pin", pin() + "px"); frame(); }
    const mo = new MutationObserver(() => { readInk(); last = -1; on(); });
    mo.observe(document.documentElement, { attributes: true });
    mo.observe(document.body, { attributes: true });
    const onResize = () => { el.style.setProperty("--pin", pin() + "px"); last = -1; on(); };
    if (!calm) { addEventListener("scroll", on, { passive: true }); addEventListener("resize", onResize); }
    return () => { mo.disconnect(); removeEventListener("scroll", on); removeEventListener("resize", onResize); if (raf) cancelAnimationFrame(raf); };
  }, []);

  return (
    <section ref={root} className="ab" aria-label="About 22° North">
      <div className="ab-stick">
        <div className="ab-label">A bit about us</div>
        <p ref={para} className="ab-para">
          <span className="sr-only">{TEXT}</span>
          {TEXT.split(" ").map((w, wi) => (
            <span className="ab-w" key={wi} aria-hidden="true">
              {Array.from(w).map((ch, ci) => <span className="ab-ch" key={ci}>{ch}</span>)}
            </span>
          ))}
        </p>
        {PILLS.map((t, i) => <span key={t} ref={(n) => { pills.current[i] = n; }} className={`ab-pill ab-pill-${i + 1}`} aria-hidden="true">{t}</span>)}
      </div>
    </section>
  );
}
