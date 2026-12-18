import { useEffect, useState, type CSSProperties } from "react";

// "Lights off" is a site-wide night mode: the page, header and footer switch to the dark palette.
// It is remembered, and shared by every component that calls useLights().
const KEY = "22n-lights", EVT = "22n-lights-change";
const read = () => { try { return localStorage.getItem(KEY) !== "0"; } catch { return true; } };

export function useLights(): [boolean, (v: boolean) => void] {
  const [on, setOn] = useState(read);
  useEffect(() => {
    const f = () => setOn(read());
    window.addEventListener(EVT, f);
    window.addEventListener("storage", f);
    return () => { window.removeEventListener(EVT, f); window.removeEventListener("storage", f); };
  }, []);
  const set = (v: boolean) => {
    try { localStorage.setItem(KEY, v ? "1" : "0"); } catch { /* storage blocked */ }
    setOn(v);
    window.dispatchEvent(new Event(EVT));
  };
  return [on, set];
}

export const NIGHT_PAGE = { "--navy": "#F3EDD9", "--bg": "#1F1713" } as CSSProperties;
export const NIGHT_NAV = { "--navy": "#F3EDD9", "--bg": "#1F1713", "--on": "#1F1713", "--pill": "#40332B", "--page": "#150F0C" } as CSSProperties;
export const NIGHT_FOOTER = { "--cream": "#1F1713", "--navy": "#F3EDD9", "--ember": "#FCB414" } as CSSProperties;

// Distortion wave: a page registers a handler; the lights toggle hands it the next value and its own button.
type Wave = (next: boolean, from: HTMLElement | null) => void;
let waveHandler: Wave | null = null;
export const setLightsWave = (h: Wave | null) => { waveHandler = h; };
export const hasLightsWave = () => waveHandler !== null;
export const runLightsWave: Wave = (next, from) => { waveHandler?.(next, from); };
