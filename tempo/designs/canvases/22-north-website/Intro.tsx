"use client";
import { useEffect, useState } from "react";
import "./intro.css";

/** Opening screen: dark umber, the wordmark, a wick that lights, then a strip of the hero opens to full screen and fades into the page. Once per visit, home page only. */
export default function Intro({ preview = false, image = "/assets/incense-lit.jpg" }: { preview?: boolean; image?: string }) {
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
    const a = window.setTimeout(() => setPhase("out"), 3000);
    const b = window.setTimeout(() => setPhase("off"), 3800);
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
      <div className="in-strip" style={{ backgroundImage: `url(${image})` }} aria-hidden="true" />
      <div className="in-mark">
        <p className="in-name">22° North</p>
        <p className="in-line">Light something slowly.</p>
      </div>
    </div>
  );
}
