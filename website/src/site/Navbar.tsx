import { useState } from "react";
import "./navbar.css";
import { sfx, useSound } from "./sound";

type Props = { className?: string; style?: React.CSSProperties; defaultSearching?: boolean; defaultMenuOpen?: boolean; cartCount?: number; onCart?: () => void };

const LINKS = [{ label: "collections", active: true }, { label: "about" }, { label: "contact" }];

// Slim top bar: wordmark left, cart centred, menu right.
// Search (as on Floema): the logo and the right-hand controls stay; the search icon becomes a white X pill
// and a white field pill grows out of it, joined by a small bridge.
export default function Navbar({ className, style, defaultSearching = false, defaultMenuOpen = false, cartCount = 0, onCart }: Props) {
  const [open, setOpenState] = useState(defaultMenuOpen);
  const [leaving, setLeaving] = useState(false); // keeps the pills mounted while they slide out
  const setOpen = (next: boolean | ((v: boolean) => boolean)) => {
    const v = typeof next === "function" ? next(open) : next;
    if (v) { sfx.slide(true); setLeaving(false); setOpenState(true); return; }
    sfx.slide(false);
    setLeaving(true);
    window.setTimeout(() => { setOpenState(false); setLeaving(false); }, 220);
  };
  const [searching, setSearching] = useState(defaultSearching);
  const [sOut, setSOut] = useState(false);
  const closeSearch = () => {
    if (sOut) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) { setSearching(false); return; }
    sfx.breath(); setSOut(true);
    window.setTimeout(() => { setSearching(false); setSOut(false); }, 340);
  };
  const [sound, setSound] = useSound();
  const [lights, setLights] = useState(true);

  return (
    <header className={`nb${searching ? " nb-searching" : ""}${open ? " nb-menuopen" : ""} ${className ?? ""}`} style={style}>
      <div className="nb-left">
        <a className="nb-logo" href="#" aria-label="22° North, home">
          22° North
        </a>
        {!searching && <span className="nb-divider" aria-hidden="true" />}
        {!searching && (
          <button type="button" className="nb-search" aria-label="Search" aria-expanded={false} onClick={() => { sfx.breath(); setSearching(true); }}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <circle cx="10.5" cy="10.5" r="6.5" />
              <path d="M15.5 15.5L21 21" />
            </svg>
          </button>
        )}
      {searching && (
        <div className={`nb-sw${sOut ? " nb-sw-out" : ""}`}>
          <svg width="0" height="0" style={{ position: "absolute" }} aria-hidden="true">
            <defs>
              <filter id="nb-goo" colorInterpolationFilters="sRGB">
                <feGaussianBlur in="SourceGraphic" stdDeviation="5" result="b" />
                <feColorMatrix in="b" mode="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 22 -10" />
              </filter>
            </defs>
          </svg>
          <div className="nb-goo" aria-hidden="true">
            <span className="nb-goo-x" />
            <span className="nb-goo-bridge" />
            <span className="nb-goo-field" />
          </div>
          <div className="nb-sbar">
            <button type="button" className="nb-sx" aria-label="Close search" onClick={closeSearch}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
            </button>
            <input
              className="nb-field"
              type="search"
              autoFocus
              placeholder="What are you looking for?"
              aria-label="Search the shop"
              onKeyDown={(e) => e.key === "Escape" && closeSearch()}
            />
          </div>
        </div>
      )}
      </div>

      <div className="nb-center" role="group" aria-label="Cart">
        <button type="button" className="nb-grid" aria-label={cartCount > 0 ? `Cart, ${cartCount} items` : "Cart"} onClick={onCart}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M5.5 8.5h13l-1 11.5h-11z" />
            <path d="M9 8.5V7a3 3 0 0 1 6 0v1.5" />
          </svg>
        </button>
        <button type="button" className="nb-exp" onClick={onCart}>
          cart{cartCount > 0 ? ` · ${cartCount}` : ""}
        </button>
      </div>

      {/* menu: the hamburger swaps for a row of dark pills and a round close button, in place */}
      <nav className="nb-right" aria-label="Main">
        {open && (
          <div className={`nb-links${leaving ? " nb-links-out" : ""}`}>
            <button type="button" className="nb-link nb-tog" aria-pressed={sound} onClick={() => setSound(!sound)}>
              sound {sound ? "on" : "off"}
            </button>
            <button type="button" className="nb-link nb-tog" aria-pressed={lights} onClick={() => { sfx.tick(lights ? 0 : 3); setLights((v) => !v); }}>
              lights {lights ? "on" : "off"}
            </button>
            {LINKS.map((l) => (
              <a key={l.label} href="#" className="nb-link" aria-current={l.active ? "page" : undefined}>
                {l.active && <i aria-hidden="true" />}
                {l.label}
              </a>
            ))}
          </div>
        )}
        <button type="button" className={`nb-menu${open && !leaving ? " nb-menu-x" : ""}`} aria-label={open && !leaving ? "Close menu" : "Menu"} aria-expanded={open && !leaving} onClick={() => setOpen(leaving ? true : !open)}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path key={open && !leaving ? "x" : "m"} d={open && !leaving ? "M6 6l12 12M18 6L6 18" : "M4 7h16M4 12h16M4 17h16"} />
          </svg>
        </button>
      </nav>
    </header>
  );
}

export function NavbarMobile() {
  return <Navbar style={{ width: 390 }} />;
}
