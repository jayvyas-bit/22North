"use client";
import { useState, type ReactNode } from "react";
import Navbar from "./Navbar";
import CartDrawer from "./CartDrawer";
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
  const count = lines.reduce((n, l) => n + l.qty, 0);
  return (
    <div className={`cx${lit ? "" : " cx-night"}`} style={{ width, ...(lit ? {} : NIGHT_PAGE) }}>
      <Navbar style={{ width }} active={active} cartCount={count} onCart={() => { sfx.slide(!cartOpen); setCartOpen((o) => !o); }} />
      <CartDrawer onCheckout={(to) => { setCartOpen(false); go("checkout", to === "bag" ? "/checkout" : "/checkout#pay"); }} open={cartOpen} lines={lines} onClose={() => { sfx.slide(false); setCartOpen(false); }}
        onQty={(key, q) => setLines((ls) => q < 1 ? ls.filter((x) => x.key !== key) : ls.map((x) => x.key === key ? { ...x, qty: Math.min(q, 20) } : x))}
        onRemove={(key) => setLines((ls) => ls.filter((x) => x.key !== key))} />
      <div className="cx-body">{children}</div>
      {footer}
    </div>
  );
}
