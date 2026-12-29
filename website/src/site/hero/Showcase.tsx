"use client";
import { useEffect, useRef } from "react";
import "./Showcase.css";

const PICS: [string, string][] = [
  ["/assets/candle-22n.webp", "A 22° North candle burning in a cream stone vessel"],
  ["/assets/terracotta.webp", "Terracotta pots lined up in warm light"],
  ["/assets/incense-lit.webp", "Two incense sticks burning, smoke curling up"],
  ["/assets/candle-makers.webp", "Three makers pouring candles at a wooden table"],
  ["/assets/flowers-ritual.webp", "Marigolds and a lit lamp at a morning ritual"],
  ["/assets/cone-holder-22n.webp", "A stone holder with a burning incense cone"],
  ["/assets/potter.webp", "A potter inspecting a freshly made piece"],
  ["/assets/bamboo.webp", "Bundles of bamboo incense sticks tied with blue ribbon"],
  ["/assets/clay-white.webp", "White clay cups and plates on a studio shelf"],
  ["/assets/clay-shelves.webp", "Shelves of handmade ceramics in the studio"],
];
const SLIDES = [...PICS, ...PICS];

/* A strip of rounded picture cards that slides sideways as the page scrolls; the card near the middle of the screen dips a little in size. */
export default function Showcase() {
  const root = useRef<HTMLElement>(null);
  const track = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = root.current, tr = track.current;
    if (!el || !tr) return;
    const cards = Array.from(tr.children) as HTMLElement[];
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let x = 0, target = 0, raf = 0, live = false, first = true;
    const measure = () => {
      const r = el.getBoundingClientRect(), vh = innerHeight, vw = innerWidth;
      const cw = cards[0].offsetWidth, gap = parseFloat(getComputedStyle(tr).columnGap) || 0;
      const p = (vh - r.top) / (vh + r.height); // 0 as it enters, 1 as it leaves
      target = -(cw * 0.6) - p * (vh + r.height) * 0.29;
      return { vw, cw, gap };
    };
    const paint = () => {
      const { vw, cw, gap } = measure();
      x = calm || first ? target : x + (target - x) * 0.14;
      first = false;
      tr.style.transform = `translate3d(${x}px,0,0)`;
      const reach = vw * 0.6;
      for (let i = 0; i < cards.length; i++) {
        const cx = x + i * (cw + gap) + cw / 2;
        const d = Math.abs(cx - vw / 2);
        const s = d > vw ? 1 : 1 - 0.04 * Math.max(0, 1 - d / reach);
        cards[i].style.transform = s === 1 ? "" : `scale(${s.toFixed(4)})`;
      }
      if (live && !calm && Math.abs(target - x) > 0.3) raf = requestAnimationFrame(paint); else raf = 0;
    };
    const kick = () => { if (!raf) raf = requestAnimationFrame(paint); };
    const io = new IntersectionObserver(([e]) => { live = e.isIntersecting; if (live) kick(); }, { rootMargin: "20% 0px" });
    io.observe(el);
    addEventListener("scroll", kick, { passive: true });
    addEventListener("resize", kick);
    paint();
    return () => { io.disconnect(); removeEventListener("scroll", kick); removeEventListener("resize", kick); cancelAnimationFrame(raf); };
  }, []);

  return (
    <section ref={root} className="sc" aria-label="From the studio">
      <div className="sc-track" ref={track}>
        {SLIDES.map(([src, alt], i) => (
          <figure className="sc-card" key={i}><img src={src} alt={alt} loading="lazy" decoding="async" draggable={false} /></figure>
        ))}
      </div>
    </section>
  );
}
