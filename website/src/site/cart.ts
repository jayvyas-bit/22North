import { useEffect, useRef, useState, type Dispatch, type SetStateAction } from "react";
import type { CartLine } from "./CartDrawer";
import { useCatalog } from "./catalog-context";
import { priceFor } from "./product-data";

const KEY = "22n-cart";
const MAX_LINE_QTY = 20; // the shop refuses more than this per item, so a saved bag is trimmed to it
const clean = (s: unknown[]): CartLine[] => s.filter(valid).map((l) => (l.qty > MAX_LINE_QTY ? { ...l, qty: MAX_LINE_QTY } : l));
const valid = (l: any): l is CartLine => l && typeof l.key === "string" && typeof l.price === "number" && Number.isInteger(l.qty) && l.qty > 0 && typeof l.img === "string";

// The cart lives on this device. It starts as `fallback` on both server and first paint, then loads the saved cart,
// so the server and browser render the same HTML. Nothing is written until the saved cart has been read.
export function usePersistedLines(persist: boolean, fallback: CartLine[]): [CartLine[], Dispatch<SetStateAction<CartLine[]>>] {
  const [lines, setLines] = useState<CartLine[]>(fallback);
  const [loaded, setLoaded] = useState(!persist);
  const prev = useRef<CartLine[] | null>(null);
  const catalog = useCatalog();
  useEffect(() => {
    if (!persist) return;
    try { const s = JSON.parse(localStorage.getItem(KEY) || "null"); if (Array.isArray(s)) setLines(clean(s)); } catch { /* storage blocked or corrupt */ }
    setLoaded(true);
  }, [persist]);
  // A bag saved before a price change shows today's price, so the total on screen is the total charged. (The server always prices the order itself.)
  useEffect(() => {
    if (!persist || !loaded) return;
    setLines((ls) => { let changed = false; const next = ls.map((l) => { const d = catalog.find((x) => x.id === l.key.split("-")[0]); const now = d && typeof d.price === "number" ? priceFor(d, Number(l.key.split("-")[1]) || 0) : undefined; if (now !== undefined && now !== l.price) { changed = true; return { ...l, price: now }; } return l; }); return changed ? next : ls; });
  }, [catalog, lines, loaded, persist]);
  // Another tab changed the bag: follow it, so this tab never checks out a stale bag.
  useEffect(() => {
    if (!persist) return;
    const on = (e: StorageEvent) => { if (e.key !== KEY) return; try { const s = JSON.parse(e.newValue || "[]"); if (Array.isArray(s)) setLines(clean(s)); } catch { /* corrupt */ } };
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
