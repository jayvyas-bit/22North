"use client";
import { useEffect, useRef, useState } from "react";
import Link from "../Link";
import { lightDevice } from "../light-device";
import "./FullVideo.css";

// Swap this one line for a different film.
const SRC = "/hero/home-film.mp4";

/* A full-screen film between the shop and the questions. Muted and looping; it plays only while on screen, never for people who prefer reduced motion. */
export default function FullVideo() {
  const box = useRef<HTMLElement>(null);
  const vid = useRef<HTMLVideoElement>(null);
  const [still, setStill] = useState(false);   // reduced motion
  const [seen, setSeen] = useState(false);
  const [load, setLoad] = useState(false);   // start downloading only when it is close to the screen

  useEffect(() => { if (matchMedia("(prefers-reduced-motion: reduce)").matches) setStill(true); }, []);
  useEffect(() => {
    const el = box.current; if (!el) return;
    const io = new IntersectionObserver(([e]) => setSeen(e.isIntersecting), { threshold: 0.35 });
    io.observe(el);
    let near: IntersectionObserver | undefined;
    if (!lightDevice()) { near = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setLoad(true); near?.disconnect(); } }, { rootMargin: "400px 0px" }); near.observe(el); }
    return () => { io.disconnect(); near?.disconnect(); };
  }, []);
  useEffect(() => {
    const v = vid.current; if (!v) return;
    if (seen && !still) v.play().catch(() => {}); else v.pause();
  }, [seen, still]);

  return (
    <section ref={box} className="fv" aria-label="Film">
      <video ref={vid} className="fv-video" src={load ? SRC : undefined} poster="/hero/home-film-poster.jpg" muted loop playsInline preload="none" aria-hidden="true" tabIndex={-1} />
      <div className="fv-copy"><h2 className="fv-line">Light something slow.</h2><Link to="/collections" label="Collections" className="fv-link">Shop the collection</Link></div>
    </section>
  );
}
