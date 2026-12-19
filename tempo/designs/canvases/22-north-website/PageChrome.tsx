import { useState, type ReactNode } from "react";
import Navbar from "./Navbar";
import CartDrawer from "./CartDrawer";
import Footer from "./Storyboard1";
import { useLights, useLightsReveal } from "./lights";

// Shared frame of the content and commerce pages: navbar, cart drawer, body, footer.
// It follows the site-wide lights toggle; `night` pins a board dark regardless.
export const light = { "--navy": "#241C17", "--bg": "#F9F4E8" } as React.CSSProperties;
export const dark = { "--navy": "#F3E9D6", "--bg": "#241C17" } as React.CSSProperties;
const fLight = { "--cream": "#F9F4E8", "--navy": "#241C17", "--ember": "#E0A010" } as React.CSSProperties;
const fDark = { "--cream": "#241C17", "--navy": "#F3E9D6", "--ember": "#FCB414" } as React.CSSProperties;
const fcss = `.fm .nf-art path[fill="#ffffff"] { fill: var(--cream); } .fm linearGradient stop, .fm radialGradient stop { stop-color: #f5b020; }`;
export const navDark = { "--navy": "#F3E9D6", "--bg": "#241C17", "--on": "#241C17", "--pill": "#40332B", "--page": "#150F0C" } as React.CSSProperties;

export default function PageChrome({ width, night: pinned, children, count = 0 }: { width: number; night?: boolean; children: ReactNode; count?: number }) {
  const [open, setOpen] = useState(false);
  const [lights] = useLights();
  useLightsReveal();
  const night = pinned || !lights;
  return (
    <div className={`cx${night ? " cx-night" : ""}`} style={{ ...(night ? dark : light), width, position: "relative" }}>
      <Navbar style={{ ...(night ? navDark : {}), width }} cartCount={count} onCart={() => setOpen((o) => !o)} />
      <CartDrawer embedded open={open} lines={[]} freeAt={599} onClose={() => setOpen(false)} onQty={() => {}} onRemove={() => {}} />
      <div className="cx-body">{children}</div>
      <div className="fm" style={{ width }}><style>{fcss}</style><Footer style={{ ...(night ? fDark : fLight), width }} /></div>
    </div>
  );
}

// Frame for the checkout and admin pages (no navbar): same palette, follows the same lights.
export function CoPage({ width, minHeight = 0, children }: { width: number; minHeight?: number; children: ReactNode }) {
  const [lights] = useLights();
  useLightsReveal();
  return <main className={`co${lights ? "" : " co-night"}`} style={{ width, minHeight, ...(lights ? light : dark) }}>{children}</main>;
}
