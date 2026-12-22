"use client";
import { useEffect, useRef } from "react";
import { startWater, type Room } from "./water";
import "./hero.css";

/**
 * Home hero: one room, no text. It runs under the navigation bar (the bar is transparent while the hero is on screen)
 * and answers the pointer with a film of water that lets the room with its candles lit through the room with the lights off (see water.ts).
 * Scroll moves the picture at a third of the page's speed and darkens it.
 */
const ROOM: Room = {
  off: "/assets/hero/room-off.webp", on: "/assets/hero/room-on.webp", offM: "/assets/hero/room-off-m.webp", onM: "/assets/hero/room-on-m.webp",
  focus: [0.5, 0.6], focusM: [0.62, 0.6], // which part of the picture stays in view when it is cropped (x, y from the top-left)
};

export default function Hero() {
  const root = useRef<HTMLElement>(null), stage = useRef<HTMLDivElement>(null), shade = useRef<HTMLDivElement>(null), gl = useRef<HTMLCanvasElement>(null);

  // The nav bar sits over the hero: tell the CSS how tall it is, and when the hero has gone by so the bar turns solid again.
  useEffect(() => {
    const el = root.current; if (!el) return;
    const de = document.documentElement;
    const measure = () => {
      const nb = document.querySelector<HTMLElement>(".cx > .nb");
      if (nb) de.style.setProperty("--nb-h", `${nb.offsetHeight}px`);
      const nh = nb?.offsetHeight ?? 72;
      if (window.scrollY > el.offsetHeight - nh - 1) de.dataset.heroPast = "1"; else delete de.dataset.heroPast;
    };
    measure();
    window.addEventListener("scroll", measure, { passive: true }); window.addEventListener("resize", measure);
    return () => { window.removeEventListener("scroll", measure); window.removeEventListener("resize", measure); delete de.dataset.heroPast; de.style.removeProperty("--nb-h"); };
  }, []);

  useEffect(() => {
    const el = root.current; if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let raf = 0, last = -1;
    const apply = () => {
      raf = 0;
      const h = el.offsetHeight || 1, y = Math.min(Math.max(window.scrollY - el.offsetTop, 0), h * 1.2), k = Math.min(1, y / h);
      if (stage.current) stage.current.style.transform = `translate3d(0,${(y * 0.32).toFixed(1)}px,0)`;
      if (shade.current) shade.current.style.opacity = String(Math.min(0.62, k * 0.62));
    };
    const on = () => { if (window.scrollY === last) return; last = window.scrollY; if (!raf) raf = requestAnimationFrame(apply); };
    window.addEventListener("scroll", on, { passive: true }); window.addEventListener("resize", on);
    apply();
    return () => { window.removeEventListener("scroll", on); window.removeEventListener("resize", on); cancelAnimationFrame(raf); };
  }, []);

  // The water only runs while the hero is on screen and the tab is visible; reduced motion keeps the still, lights-off room.
  useEffect(() => {
    const el = root.current, cv = gl.current;
    if (!el || !cv || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let stop: (() => void) | null = null;
    try { stop = startWater(cv, el, ROOM); } catch { stop = null; }
    return () => stop?.();
  }, []);

  return (
    <section ref={root} className="hero" aria-label="22° North">
      <div ref={stage} className="hero__stage" aria-hidden="true">
        <picture>
          <source media="(max-aspect-ratio: 21/20)" srcSet={ROOM.offM} />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="hero__img" src={ROOM.off} alt="" fetchPriority="high" decoding="async" />
        </picture>
        <canvas ref={gl} className="hero__gl" />
      </div>
      <div ref={shade} className="hero__shade" aria-hidden="true" />
    </section>
  );
}
