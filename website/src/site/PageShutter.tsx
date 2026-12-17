"use client";
import { useEffect, useRef, useState } from "react";
import "./shutter.css";

// Page-to-page transition, after the reference: six full-height pillars drop from the top and cover the page,
// the destination's name runs across them as one line, the route changes underneath, then the pillars lift away.
const N = 6, DOWN_MS = 500, STAGGER = 55, SWAP_AT = 800, UP_DELAY = 80, DONE_AT = 920;

export function usePageShutter(bg: string, ink: string) {
  const [phase, setPhase] = useState<"idle" | "down" | "up">("idle");
  const [label, setLabel] = useState("");
  const busy = useRef(false);

  // Call instead of setting the route: runs the shutter, then `change()` while the page is covered.
  const go = (label: string, change: () => void) => {
    if (busy.current) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) { change(); window.scrollTo(0, 0); return; }
    busy.current = true;
    setLabel(label); setPhase("down");
    window.setTimeout(() => {
      change(); window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
      window.setTimeout(() => setPhase("up"), UP_DELAY);
      window.setTimeout(() => { setPhase("idle"); busy.current = false; }, DONE_AT);
    }, SWAP_AT);
  };

  const node = phase === "idle" ? null : (
    <div className="ps" aria-hidden="true" style={{ "--ps-bg": bg, "--ps-ink": ink } as React.CSSProperties}>
      {Array.from({ length: N }, (_, i) => (
        <div key={`${phase}-${i}`} className="ps-col" style={{ animation: `${phase === "down" ? "ps-down" : "ps-up"} ${DOWN_MS}ms cubic-bezier(0.22, 1, 0.36, 1) ${STAGGER * i}ms both` }}>
          <span className="ps-word" style={{ left: `calc(${-i} * 100vw / ${N})` }}>{label}</span>
        </div>
      ))}
    </div>
  );
  useEffect(() => () => { busy.current = false; }, []);
  return { node, go };
}
