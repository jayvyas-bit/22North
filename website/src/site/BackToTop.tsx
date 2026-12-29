"use client";
import { useEffect, useState } from "react";
import "./BackToTop.css";

/* A small round arrow that appears once you have scrolled a screen or so, and glides back to the top. */
export default function BackToTop() {
  const [show, setShow] = useState(false);
  useEffect(() => {
    let last = window.scrollY;
    // On phones it only appears while scrolling back up, so it never sits on top of what you are reading.
    const on = () => {
      const y = window.scrollY, up = y < last; last = y;
      setShow(y > window.innerHeight * 1.2 && (window.innerWidth > 700 || up));
    };
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);
  const up = () => {
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({ top: 0, behavior: calm ? "auto" : "smooth" });
  };
  return (
    <button type="button" className={`btt${show ? " btt-on" : ""}`} onClick={up} aria-label="Back to top" tabIndex={show ? 0 : -1}>
      <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 19V5M6 11l6-6 6 6" /></svg>
    </button>
  );
}
