"use client";
import { useEffect, useRef, useState } from "react";
import "./shutter.css";

// Page-to-page transition, after the reference: six full-height pillars drop from the top and cover the page,
// the destination's name runs across them as one line, the route changes underneath, then the pillars lift away.
const N = 6, DOWN_MS = 220, STAGGER = 20, SWAP_AT = 320, UP_DELAY = 30;
// Task pages (paying, orders, search) swap at once: nobody wants a curtain between them and the thing they came to do.
const PLAIN = new Set(["checkout", "orders", "account", "track", "search"]);

export function usePageShutter(bg: string, ink: string, path = "") {
  const [phase, setPhase] = useState<"idle" | "down" | "up">("idle");
  const [label, setLabel] = useState("");
  const busy = useRef(false);
  const now = useRef(path); now.current = path;

  // Call instead of setting the route: runs the shutter, then `change()` while the page is covered.
  const go = (label: string, change: () => void) => {
    if (busy.current) return;
    if (PLAIN.has(label.toLowerCase()) || window.matchMedia("(prefers-reduced-motion: reduce)").matches) { change(); window.scrollTo(0, 0); return; }
    busy.current = true;
    const from = now.current;
    setLabel(label.charAt(0).toUpperCase() + label.slice(1)); setPhase("down");
    window.setTimeout(() => {
      change();
      // Lift only once the new route has actually rendered (or after 4s), so the old page never flashes back.
      const t0 = performance.now();
      const wait = () => {
        if (now.current !== from || performance.now() - t0 > 4000) {
          window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
          requestAnimationFrame(() => requestAnimationFrame(() => {
            setPhase("up");
            window.setTimeout(() => { setPhase("idle"); busy.current = false; }, DOWN_MS + STAGGER * N);
          }));
        } else window.setTimeout(wait, 30);
      };
      window.setTimeout(wait, UP_DELAY);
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
