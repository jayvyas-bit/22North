"use client";
import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import "./loader.css";

/** Loading screen: the wordmark splits, a photo opens in the gap as the percent climbs, the gap shuts to a bar and the screen lifts away. Once per visit; skipped for reduced motion. */
// The admin panel is a tool, not a storefront: it never shows the intro.
export default function Loader(props: LoaderProps) {
  const path = usePathname();
  if (!props.preview && path?.startsWith("/admin")) return null;
  return <LoaderInner {...props} />;
}

type LoaderProps = { preview?: boolean; image?: string; images?: string[] };
function LoaderInner({ preview = false, image = "/assets/candle-22n.webp", images }: LoaderProps) {
  const imgs = images ?? (image === "/assets/candle-22n.webp" ? [image, "/assets/incense-lit.webp", "/assets/terracotta.webp"] : [image]);
  const [phase, setPhase] = useState<"on" | "shut" | "out" | "off">("on");
  const [p, setP] = useState(preview ? 0.62 : 0);
  const ready = useRef(false);

  useEffect(() => {
    if (preview) return;
    let seen = false;
    try { seen = !!sessionStorage.getItem("22n-loaded"); sessionStorage.setItem("22n-loaded", "1"); } catch { /* storage blocked */ }
    const q = new URLSearchParams(window.location.search), replay = q.has("loader");
    if ((seen && !replay) || q.has("noloader") || window.matchMedia("(prefers-reduced-motion: reduce)").matches) { setPhase("off"); return; }

    Promise.all([
      ...imgs.map((src) => { const im = new Image(); im.src = src; return im.decode().catch(() => undefined); }),
      document.readyState === "complete" ? Promise.resolve() : new Promise<void>((r) => window.addEventListener("load", () => r(), { once: true })),
    ]).then(() => { ready.current = true; });

    const t0 = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      const t = Math.min(1, (now - t0) / 1500);
      const ramp = 1 - Math.pow(1 - t, 3);
      const next = ready.current ? ramp : Math.min(ramp, 0.9);
      setP((v) => Math.max(v, next));
      if (next >= 1) { setPhase("shut"); return; }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [preview]);  // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (phase === "shut") { const a = window.setTimeout(() => setPhase("out"), 380); return () => clearTimeout(a); }
    if (phase === "out") { const a = window.setTimeout(() => setPhase("off"), 750); return () => clearTimeout(a); }
  }, [phase]);

  useEffect(() => {
    if (preview || phase === "off") return;
    const prev = document.body.style.overflow; document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = prev; };
  }, [phase, preview]);

  if (phase === "off") return null;
  const pct = Math.round(p * 100);
  return (
    <div className={`ld${phase === "shut" ? " ld-shut" : ""}${phase === "out" ? " ld-shut ld-out" : ""}${preview ? " ld-preview" : ""}`} style={{ "--p": p } as React.CSSProperties} role="status" aria-label={`Loading ${pct}%`}>
      <div className="ld-mark" aria-hidden="true">
        <span className="ld-a">22°</span>
        <span className="ld-gap">{imgs.map((src, i) => <img key={src} src={src} alt="" className={i === Math.min(imgs.length - 1, Math.floor(p * imgs.length)) ? "on" : ""} />)}</span>
        <span className="ld-b">North</span>
      </div>
      <p className="ld-l" aria-hidden="true">(Loading)</p>
      <p className="ld-r" aria-hidden="true">{pct}%</p>
    </div>
  );
}
