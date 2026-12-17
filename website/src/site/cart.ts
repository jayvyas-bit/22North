import { useEffect, useState, type Dispatch, type SetStateAction } from "react";
import type { CartLine } from "./CartDrawer";

const KEY = "22n-cart";
const valid = (l: any): l is CartLine => l && typeof l.key === "string" && typeof l.price === "number" && Number.isInteger(l.qty) && l.qty > 0 && typeof l.img === "string";

// The cart lives on this device. It starts as `fallback` on both server and first paint, then loads the saved cart,
// so the server and browser render the same HTML. Nothing is written until the saved cart has been read.
export function usePersistedLines(persist: boolean, fallback: CartLine[]): [CartLine[], Dispatch<SetStateAction<CartLine[]>>] {
  const [lines, setLines] = useState<CartLine[]>(fallback);
  const [loaded, setLoaded] = useState(!persist);
  useEffect(() => {
    if (!persist) return;
    try { const s = JSON.parse(localStorage.getItem(KEY) || "null"); if (Array.isArray(s)) setLines(s.filter(valid)); } catch { /* storage blocked or corrupt */ }
    setLoaded(true);
  }, [persist]);
  useEffect(() => {
    if (!persist || !loaded) return;
    try { localStorage.setItem(KEY, JSON.stringify(lines)); } catch { /* storage blocked */ }
  }, [lines, loaded, persist]);
  return [lines, setLines];
}
