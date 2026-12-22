import { useEffect, useSyncExternalStore, type CSSProperties } from "react";
import { flushSync } from "react-dom";

// "Lights off" is a site-wide night mode: the page, header and footer switch to the dark palette.
// Night is the default; the page is lit only once a visitor has switched the lights on. It is remembered, and shared by every component that calls useLights().
const KEY = "22n-lights", EVT = "22n-lights-change";
const read = () => { try { return localStorage.getItem(KEY) === "1"; } catch { return false; } };
const subscribe = (cb: () => void) => {
  window.addEventListener(EVT, cb);
  window.addEventListener("storage", cb);
  return () => { window.removeEventListener(EVT, cb); window.removeEventListener("storage", cb); };
};

export function useLights(): [boolean, (v: boolean) => void] {
  // The server always renders the night page; the browser then switches to the saved choice without a hydration mismatch.
  const on = useSyncExternalStore(subscribe, read, () => false);
  const set = (v: boolean) => {
    try { localStorage.setItem(KEY, v ? "1" : "0"); } catch { /* storage blocked */ }
    window.dispatchEvent(new Event(EVT));
  };
  return [on, set];
}

export const NIGHT_PAGE = { "--navy": "#F3EDD9", "--bg": "#1F1713" } as CSSProperties;
export const NIGHT_NAV = { "--navy": "#F3EDD9", "--bg": "#1F1713", "--on": "#1F1713", "--pill": "#40332B", "--page": "#150F0C" } as CSSProperties;
export const NIGHT_FOOTER = { "--cream": "#1F1713", "--navy": "#F3EDD9", "--ember": "#FCB414" } as CSSProperties;

// Lights reveal: a page registers a handler; the lights toggle hands it the next value and its own button.
type Wave = (next: boolean, from: HTMLElement | null) => void;
const handlers: Wave[] = [];
const registerLightsWave = (h: Wave) => { handlers.push(h); return () => { const i = handlers.indexOf(h); if (i >= 0) handlers.splice(i, 1); }; };
export const hasLightsWave = () => handlers.length > 0;
export const runLightsWave: Wave = (next, from) => { handlers[handlers.length - 1]?.(next, from); };

const REVEAL_CSS = `@property --lr { syntax: "<length>"; inherits: true; initial-value: 4000px; }
::view-transition-old(root), ::view-transition-new(root) { animation: none; mix-blend-mode: normal; }
::view-transition-old(root) { z-index: 1; }
::view-transition-new(root) { z-index: 2; -webkit-mask-image: radial-gradient(circle at var(--lx, 50%) var(--ly, 0), #000 calc(var(--lr) - 160px), transparent var(--lr)); mask-image: radial-gradient(circle at var(--lx, 50%) var(--ly, 0), #000 calc(var(--lr) - 160px), transparent var(--lr)); }
@media (prefers-reduced-motion: reduce) { ::view-transition-group(*), ::view-transition-old(*), ::view-transition-new(*) { animation: none !important; } }`;

// Every page that follows the lights calls this once: the toggle then reveals the new palette as a soft circle growing from the switch.
// Falls back to an instant swap where view transitions or motion are unavailable.
export function useLightsReveal() {
  const [, setLights] = useLights();
  useEffect(() => {
    if (!document.getElementById("22n-reveal-css")) {
      const st = document.createElement("style"); st.id = "22n-reveal-css"; st.textContent = REVEAL_CSS; document.head.appendChild(st);
    }
    return registerLightsWave((next, from) => {
      const vt = (document as Document & { startViewTransition?: (cb: () => void) => { ready: Promise<void> } }).startViewTransition;
      const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (!vt || calm) { setLights(next); return; }
      const r = from?.getBoundingClientRect();
      const x = r ? r.left + r.width / 2 : window.innerWidth / 2, y = r ? r.top + r.height / 2 : 0;
      const end = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y));
      const el = document.documentElement;
      el.style.setProperty("--lx", `${x}px`); el.style.setProperty("--ly", `${y}px`);
      const t = vt.call(document, () => flushSync(() => setLights(next)));
      t.ready.then(() => el.animate(
        { "--lr": ["0px", `${end + 160}px`] } as unknown as PropertyIndexedKeyframes,
        { duration: 1100, easing: "cubic-bezier(.33,0,.2,1)", pseudoElement: "::view-transition-new(root)" },
      )).catch(() => {});
    });
  }, []);
}
