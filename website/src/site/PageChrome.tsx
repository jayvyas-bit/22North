"use client";
import { useEffect, useState, type ReactNode } from "react";
import Navbar from "./Navbar";
import CartDrawer from "./CartDrawer";
import BackToTop from "./BackToTop";
import { sfx } from "./sound";
import { usePersistedLines } from "./cart";
import { useLights, NIGHT_PAGE } from "./lights";
import { useShell } from "../app/Shell";
import "./page.css";

// Navbar + content + footer, for every page that is not the collection or product page.
export default function PageChrome({ children, active = "collections" }: { children: ReactNode; active?: string }) {
  const { width, footer, go } = useShell();
  const [lines, setLines] = usePersistedLines(true, []);
  const [cartOpen, setCartOpen] = useState(false);
  const [lit] = useLights();
  // Other pages (the wishlist) can drop a line into the bag: dispatch "22n-bag-add" with a line, and the drawer opens.
  useEffect(() => {
    const on = (e: Event) => { const l = (e as CustomEvent).detail; if (!l || typeof l.key !== "string") return; setLines((ls) => ls.some((x) => x.key === l.key) ? ls.map((x) => x.key === l.key ? { ...x, qty: Math.min(x.qty + 1, 20) } : x) : [...ls, { ...l, qty: 1 }]); sfx.slide(true); setCartOpen(true); };
    window.addEventListener("22n-bag-add", on);
    return () => window.removeEventListener("22n-bag-add", on);
  }, [setLines]);
  const count = lines.reduce((n, l) => n + l.qty, 0);
  return (
    <div className={`cx${lit ? "" : " cx-night"}`} style={{ width, ...(lit ? {} : NIGHT_PAGE) }}>
      <Navbar style={{ width }} active={active} cartCount={count} onCart={() => { sfx.slide(!cartOpen); setCartOpen((o) => !o); }} />
      <CartDrawer onCheckout={() => { setCartOpen(false); go("checkout", "/checkout"); }} open={cartOpen} lines={lines} onClose={() => { sfx.slide(false); setCartOpen(false); }}
        onQty={(key, q) => setLines((ls) => q < 1 ? ls.filter((x) => x.key !== key) : ls.map((x) => x.key === key ? { ...x, qty: Math.min(q, 20) } : x))}
        onRemove={(key) => setLines((ls) => ls.filter((x) => x.key !== key))} onRestore={(l, i) => setLines((ls) => ls.some((x) => x.key === l.key) ? ls : [...ls.slice(0, Math.max(0, i)), l, ...ls.slice(Math.max(0, i))])} />
      <div className="cx-body">{children}</div>
      {footer}
      <BackToTop />
    </div>
  );
}
