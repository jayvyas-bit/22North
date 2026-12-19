import { useEffect, useRef, useState, type Dispatch, type SetStateAction } from "react";
import type { CartLine } from "./CartDrawer";

const KEY = "22n-cart";
const valid = (l: any): l is CartLine => l && typeof l.key === "string" && typeof l.price === "number" && Number.isInteger(l.qty) && l.qty > 0 && typeof l.img === "string";

// The cart lives on this device. It starts as `fallback` on both server and first paint, then loads the saved cart,
// so the server and browser render the same HTML. Nothing is written until the saved cart has been read.
export function usePersistedLines(persist: boolean, fallback: CartLine[]): [CartLine[], Dispatch<SetStateAction<CartLine[]>>] {
  const [lines, setLines] = useState<CartLine[]>(fallback);
  const [loaded, setLoaded] = useState(!persist);
  const prev = useRef<CartLine[] | null>(null);
  useEffect(() => {
    if (!persist) return;
    try { const s = JSON.parse(localStorage.getItem(KEY) || "null"); if (Array.isArray(s)) setLines(s.filter(valid)); } catch { /* storage blocked or corrupt */ }
    setLoaded(true);
  }, [persist]);
  // Another tab changed the bag: follow it, so this tab never checks out a stale bag.
  useEffect(() => {
    if (!persist) return;
    const on = (e: StorageEvent) => { if (e.key !== KEY) return; try { const s = JSON.parse(e.newValue || "[]"); if (Array.isArray(s)) setLines(s.filter(valid)); } catch { /* corrupt */ } };
    window.addEventListener("storage", on);
    return () => window.removeEventListener("storage", on);
  }, [persist]);
  useEffect(() => {
    if (!persist || !loaded) return;
    try { localStorage.setItem(KEY, JSON.stringify(lines)); } catch { /* storage blocked */ }
    // Tell the ad pixels about a real add (a line appeared or its quantity went up), not the first load of a saved cart.
    const was = prev.current; prev.current = lines;
    if (was) for (const l of lines) { const b = was.find((x) => x.key === l.key); if (!b || l.qty > b.qty) window.dispatchEvent(new CustomEvent("22n-add", { detail: { id: l.key.split("-")[0], name: l.name, value: l.price * (l.qty - (b?.qty ?? 0)), qty: l.qty - (b?.qty ?? 0) } })); }
  }, [lines, loaded, persist]);
  return [lines, setLines];
}
