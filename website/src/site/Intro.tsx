"use client";
import { useEffect, useState } from "react";
import "./intro.css";

/** Opening screen: dark umber, the wordmark, a wick that lights, then the screen lifts away. Once per visit, home page only. */
export default function Intro({ preview = false }: { preview?: boolean }) {
  const [phase, setPhase] = useState<"off" | "on" | "out">(preview ? "on" : "off");
  useEffect(() => {
    if (preview) return;
    try {
      const replay = new URLSearchParams(window.location.search).has("intro");
      if (window.location.pathname !== "/" || (!replay && sessionStorage.getItem("22n-intro"))) return;
      sessionStorage.setItem("22n-intro", "1");
    } catch { return; }
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    setPhase("on");
    const a = window.setTimeout(() => setPhase("out"), 2200);
    const b = window.setTimeout(() => setPhase("off"), 3000);
    return () => { clearTimeout(a); clearTimeout(b); };
  }, [preview]);
  useEffect(() => {
    if (preview || phase === "off") return;
    const prev = document.body.style.overflow; document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = prev; };
  }, [phase, preview]);
  if (phase === "off") return null;
  const skip = () => setPhase("out");
  return (
    <div className={`in-screen${phase === "out" ? " in-out" : ""}${preview ? " in-preview" : ""}`} role="presentation" onClick={preview ? undefined : skip}>
      <div className="in-mark">
        <svg className="in-flame" viewBox="0 0 24 40" aria-hidden="true"><path d="M12 2c3 6 7 10 7 18a7 7 0 0 1-14 0c0-4 2-6 4-9 .6 2 1.5 3 2.5 3.4C11 11 11 6 12 2Z" /></svg>
        <span className="in-wick" aria-hidden="true" />
        <p className="in-name">22° North</p>
        <p className="in-line">Light something slowly.</p>
      </div>
    </div>
  );
}
