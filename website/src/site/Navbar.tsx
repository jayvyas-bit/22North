"use client";
import { useLights, NIGHT_NAV, hasLightsWave, runLightsWave } from "./lights";
import { useEffect, useRef, useState } from "react";
import "./navbar.css";
import { sfx, useSound } from "./sound";
import { useNav } from "./navctx";
import { suggest } from "./search-index";
import { useCatalog } from "./catalog-context";
import { useAuth, openAuth } from "./auth";

type Props = { className?: string; style?: React.CSSProperties; defaultSearching?: boolean; defaultMenuOpen?: boolean; cartCount?: number; onCart?: () => void; onHome?: () => void; active?: string };

const LINKS = [{ label: "collections", href: "/collections" }, { label: "about", href: "/about" }, { label: "contact", href: "/contact" }];
// One 24px line-icon family (1.6 stroke, round caps), matching the cart and search icons.
const ICONS: Record<string, string[]> = {
  soundOn: ["M4 9.5h3.5L12 6v12l-4.5-3.5H4z", "M15.5 9a4 4 0 0 1 0 6", "M18 6.5a8 8 0 0 1 0 11"],
  soundOff: ["M4 9.5h3.5L12 6v12l-4.5-3.5H4z", "M16 9.5l4.5 5M20.5 9.5l-4.5 5"],
  lightsOn: ["M9 17.5h6", "M10 20.5h4", "M12 3.5a5.5 5.5 0 0 0-3.2 10c.5.4.7.9.7 1.5V16h5v-1c0-.6.2-1.1.7-1.5A5.5 5.5 0 0 0 12 3.5z"],
  lightsOff: ["M9 17.5h6", "M10 20.5h4", "M12 3.5a5.5 5.5 0 0 0-3.2 10c.5.4.7.9.7 1.5V16h5v-1c0-.6.2-1.1.7-1.5A5.5 5.5 0 0 0 12 3.5z", "M4 4l16 16"],
  collections: ["M4.5 4.5h6v6h-6z", "M13.5 4.5h6v6h-6z", "M4.5 13.5h6v6h-6z", "M13.5 13.5h6v6h-6z"],
  about: ["M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17z", "M12 11v5", "M12 7.8v.1"],
  contact: ["M4 6.5h16v11H4z", "M4.5 7l7.5 6 7.5-6"],
  account: ["M12 3.5a4 4 0 1 0 0 8 4 4 0 0 0 0-8z", "M4.5 20.5c.6-3.6 3.6-5.5 7.5-5.5s6.9 1.9 7.5 5.5"],
};
const Icon = ({ n }: { n: string }) => <svg className="nb-ico" viewBox="0 0 24 24" aria-hidden="true">{ICONS[n].map((d) => <path key={d} d={d} />)}</svg>;

// Palmer-style hover: each letter rolls up and out while a copy rolls in from below, staggered left to right.
const Roll = ({ text }: { text: string }) => (
  <span className="nb-roll" aria-hidden="true">
    {Array.from(text).map((c, i) => (
      <span className="nb-rc" key={i} style={{ "--i": i } as React.CSSProperties}>
        <span className="nb-rc-in" data-c={c === " " ? "\u00a0" : c}><span>{c === " " ? "\u00a0" : c}</span></span>
      </span>
    ))}
  </span>
);

// Slim top bar: wordmark left, cart centred, menu right.
// Search (as on Floema): the logo and the right-hand controls stay; the search icon becomes a white X pill
// and a white field pill grows out of it, joined by a small bridge.
export default function Navbar({ className, style, defaultSearching = false, defaultMenuOpen = false, cartCount = 0, onCart, onHome, active = "collections" }: Props) {
  const nav = useNav();
  const { sb: authSb, signedIn } = useAuth();
  const [sq, setSq] = useState("");
  const sugg = suggest(useCatalog(), sq);
  const goTo = (e: React.MouseEvent, label: string, to: string) => {
    if (!nav) return; // canvas / standalone: leave the link inert
    e.preventDefault();
    if (to === window.location.pathname) { window.scrollTo({ top: 0, behavior: "smooth" }); return; } // already here
    nav.go(label, to);
  };
  const [open, setOpenState] = useState(defaultMenuOpen);
  const [leaving, setLeaving] = useState(false); // keeps the pills mounted while they slide out
  useEffect(() => { // the full-screen menu on phones holds the page still behind it
    if (!open || !window.matchMedia("(max-width: 560px)").matches) return;
    const prev = document.body.style.overflow; document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = prev; };
  }, [open]);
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
  const [pulse, setPulse] = useState(false);
  const prevCount = useRef(cartCount);
  useEffect(() => {
    if (cartCount > prevCount.current) { setPulse(true); const t = window.setTimeout(() => setPulse(false), 700); prevCount.current = cartCount; return () => window.clearTimeout(t); }
    prevCount.current = cartCount;
  }, [cartCount]);
  const [sound, setSound] = useSound();
  const [lights, setLights] = useLights();

  return (
    <header className={`nb${searching ? " nb-searching" : ""}${open ? " nb-menuopen" : ""} ${className ?? ""}`} style={lights ? style : { ...style, ...NIGHT_NAV }}>
      <div className="nb-left">
        <a className="nb-logo" href="/" aria-label="22° North, home" onClick={onHome ? (e) => { e.preventDefault(); if (window.location.pathname === "/") window.scrollTo({ top: 0, behavior: "smooth" }); else onHome(); } : (e) => goTo(e, "home", "/")}>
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
              placeholder={typeof window !== "undefined" && window.matchMedia("(max-width: 560px)").matches ? "Search the shop" : "What are you looking for?"}
              aria-label="Search the shop"
              value={sq}
              onChange={(e) => setSq(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Escape") closeSearch();
                if (e.key === "Enter") {
                  const q = e.currentTarget.value.trim();
                  if (q && nav) nav.go("search", `/search?q=${encodeURIComponent(q)}`);
                }
              }}
            />
            {sugg.length > 0 && <ul className="nb-sug" aria-label="Suggestions">{sugg.map((x) => <li key={x.slug}><a href={`/products/${x.slug}`} onClick={(e) => { if (nav) { e.preventDefault(); nav.go(x.name, `/products/${x.slug}`); } }}><span>{x.name}</span><small>{x.type}, ₹{x.price}</small></a></li>)}</ul>}
          </div>
        </div>
      )}
      </div>

      <div className={`nb-center${pulse ? " nb-pulse" : ""}`} role="group" aria-label="Cart">
        <button type="button" className="nb-grid" aria-hidden="true" tabIndex={-1} onClick={onCart}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M5.5 8.5h13l-1 11.5h-11z" />
            <path d="M9 8.5V7a3 3 0 0 1 6 0v1.5" />
          </svg>
        </button>
        <button type="button" className="nb-exp" aria-label={cartCount > 0 ? `Cart, ${cartCount} items` : "Cart"} onClick={onCart}>
          <Roll text={`Cart${cartCount > 0 ? ` (${cartCount})` : ""}`} />
        </button>
      </div>

      {/* menu: the hamburger swaps for a row of dark pills and a round close button, in place */}
      <nav className="nb-right" aria-label="Main">
        {open && (
          <div className={`nb-links${leaving ? " nb-links-out" : ""}`}>
            {LINKS.filter((l) => l.label !== "account").map((l) => (
              <a key={l.label} href={l.href} className="nb-link" aria-current={l.label === active ? "page" : undefined} onClick={(e) => goTo(e, l.label, l.href)}>
                <Icon n={l.label} /><span className="nb-lbl">{l.label}</span>
              </a>
            ))}
            <div className="nb-group" role="group" aria-label="Settings and account">
              <button type="button" className="nb-link nb-tog nb-icon nb-snd" aria-pressed={sound} title={`Sound ${sound ? "on" : "off"}`} onClick={() => setSound(!sound)}>
                <Icon n={sound ? "soundOn" : "soundOff"} /><span className="nb-lbl">sound {sound ? "on" : "off"}</span>
              </button>
              <button type="button" className="nb-link nb-tog nb-icon" aria-pressed={lights} title={`Lights ${lights ? "on" : "off"}`} onClick={(e) => { sfx.tick(lights ? 0 : 3); if (hasLightsWave()) runLightsWave(!lights, e.currentTarget); else setLights(!lights); }}>
                <Icon n={lights ? "lightsOn" : "lightsOff"} /><span className="nb-lbl">lights {lights ? "on" : "off"}</span>
              </button>
              <a href="/account" className="nb-link nb-icon" title="Account" aria-current={active === "account" ? "page" : undefined} onClick={(e) => { if (authSb && !signedIn) { e.preventDefault(); setOpen(false); openAuth("in", "/account"); return; } goTo(e, "account", "/account"); }}>
                <Icon n="account" /><span className="nb-lbl">{signedIn ? "my account" : "sign in"}</span>
              </a>
            </div>
          </div>
        )}
        {!searching && !open && (
          <button type="button" className="nb-search nb-search-m" aria-label="Search" onClick={() => { sfx.breath(); setSearching(true); }}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5" /><path d="M15.5 15.5L21 21" /></svg>
          </button>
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
