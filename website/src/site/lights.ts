import { useSyncExternalStore, type CSSProperties } from "react";

// "Lights off" is a site-wide night mode: the page, header and footer switch to the dark palette.
// It is remembered, and shared by every component that calls useLights().
const KEY = "22n-lights", EVT = "22n-lights-change";
const read = () => { try { return localStorage.getItem(KEY) !== "0"; } catch { return true; } };
const subscribe = (cb: () => void) => {
  window.addEventListener(EVT, cb);
  window.addEventListener("storage", cb);
  return () => { window.removeEventListener(EVT, cb); window.removeEventListener("storage", cb); };
};

export function useLights(): [boolean, (v: boolean) => void] {
  // The server always renders the lit page; the browser then switches to the saved choice without a hydration mismatch.
  const on = useSyncExternalStore(subscribe, read, () => true);
  const set = (v: boolean) => {
    try { localStorage.setItem(KEY, v ? "1" : "0"); } catch { /* storage blocked */ }
    window.dispatchEvent(new Event(EVT));
  };
  return [on, set];
}

export const NIGHT_PAGE = { "--navy": "#F3EDD9", "--bg": "#1F1713" } as CSSProperties;
export const NIGHT_NAV = { "--navy": "#F3EDD9", "--bg": "#1F1713", "--on": "#1F1713", "--pill": "#40332B", "--page": "#150F0C" } as CSSProperties;
export const NIGHT_FOOTER = { "--cream": "#1F1713", "--navy": "#F3EDD9", "--ember": "#FCB414" } as CSSProperties;
