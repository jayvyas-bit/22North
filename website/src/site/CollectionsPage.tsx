import { useLights, NIGHT_PAGE } from "./lights";
import { useEffect, useRef, useState, type ReactNode } from "react";
import "./collections.css";
import Navbar from "./Navbar";
import FiltersTiles from "./Filters";
import { sfx } from "./sound";
import CartDrawer, { type CartLine } from "./CartDrawer";
import candle from "./assets/candle-22n.png";
import cone from "./assets/cone-holder-22n.png";
import incenseLit from "./assets/incense-lit.jpg";
import terracotta from "./assets/terracotta.jpg";
import clayWhite from "./assets/clay-white.jpg";
import bamboo from "./assets/bamboo.jpg";
import potter from "./assets/potter.jpg";
import shelves from "./assets/clay-shelves.jpg";

type Props = { style?: React.CSSProperties; width?: number; footer?: ReactNode; defaultRitual?: string; defaultAdded?: number; persist?: boolean; onOpenProduct?: (id: string) => void };

const SCENTS = [
  { name: "Sandalwood", color: "#B98B5A" },
  { name: "Rose", color: "#C98F8A" },
  { name: "Oud", color: "#5A4636" },
  { name: "Jasmine", color: "#DCC57A" },
  { name: "Vetiver", color: "#7C8466" },
];

// Placeholder range, prices and burn times. Swap in real data (and real photos / video) when final.
type Product = { id: string; type: string; name: string; note: string; price: number; burn: string; sizes: string[]; img: string; alt: string; contain?: boolean; tag?: string; rituals: string[]; scents: number[]; colour?: string };
const ALL = [0, 1, 2, 3, 4];
const PRODUCTS: Product[] = [
  { id: "p1", type: "Candles", name: "Stone Candle", note: "Poured by hand into stone", price: 950, burn: "30 hr burn", sizes: ["150 g"], img: candle, alt: clayWhite, contain: true, rituals: ["Evening", "Gifting"], scents: [1, 3] },
  { id: "p2", type: "Incense", name: "Morning Sandal", note: "Rolled by hand. A slow, even burn", price: 450, burn: "40 min burn", sizes: ["25 sticks"], img: incenseLit, alt: bamboo, tag: "New", rituals: ["Morning"], scents: ALL },
  { id: "p3", type: "Dhoop", name: "Temple Dhoop", note: "Rolled by hand. Dense, resinous, slow", price: 540, burn: "30 min burn", sizes: ["20 sticks"], img: terracotta, alt: potter, rituals: ["Morning", "Evening"], scents: ALL },
  { id: "p4", type: "Dhoop cones", name: "Cone Dhoop", note: "Pressed by hand. Twenty-five minutes each", price: 490, burn: "25 min per cone", sizes: ["20 cones"], img: cone, alt: terracotta, contain: true, rituals: ["Evening"], scents: ALL },
  { id: "p5", type: "Home decor", name: "Clay Vessel", note: "Thrown by hand. Sandstone glaze", price: 1200, burn: "Single piece", sizes: ["350 g"], img: clayWhite, alt: shelves, rituals: ["Gifting"], scents: [], colour: "Sand" },
  { id: "p6", type: "Home decor", name: "Terracotta Jar", note: "A lidded jar in terracotta, for the shelf", price: 1400, burn: "Single piece", sizes: ["420 g"], img: shelves, alt: potter, rituals: ["Gifting"], scents: [], colour: "Terracotta" },
];
const RITUALS = ["All", "Morning", "Evening", "Gifting"];
const FREE_SHIPPING = 599;
const inr = (n: number) => "₹" + n.toLocaleString("en-IN");


// Premium add-to-cart: a small copy of the product lifts off the tile, arcs up to the cart button, and the button answers.
function flyToCart(root: HTMLElement | null, from: DOMRect, img: string, contain: boolean | undefined, onLand: () => void, live = true) {
  const target = root?.querySelector<HTMLElement>(".nb-grid");
  const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!root || !target || still || !live || typeof Element.prototype.animate !== "function") { onLand(); return; }
  const t = target.getBoundingClientRect();
  const w = 96, h = 120;
  const sx = from.left + from.width / 2 - w / 2, sy = from.top + from.height / 2 - h / 2;
  const dx = t.left + t.width / 2 - (sx + w / 2), dy = t.top + t.height / 2 - (sy + h / 2);
  const outer = document.createElement("div");
  const inner = document.createElement("div");
  outer.setAttribute("aria-hidden", "true");
  Object.assign(outer.style, { position: "fixed", left: sx + "px", top: sy + "px", width: w + "px", height: h + "px", zIndex: "200", pointerEvents: "none" });
  Object.assign(inner.style, { width: "100%", height: "100%", borderRadius: "6px", overflow: "hidden", background: "#EDE7DA", boxShadow: "0 18px 40px rgba(36,28,23,.28)", willChange: "transform" });
  const im = document.createElement("img");
  im.src = img; im.alt = "";
  Object.assign(im.style, { width: "100%", height: "100%", objectFit: contain ? "contain" : "cover", display: "block" });
  inner.appendChild(im); outer.appendChild(inner); document.body.appendChild(outer);
  const ms = 820;
  // x eases evenly while y lingers then dives, which draws an arc without any path maths
  outer.animate([{ transform: "translateX(0)" }, { transform: `translateX(${dx}px)` }], { duration: ms, easing: "cubic-bezier(.45,.05,.25,1)", fill: "forwards" });
  const lift = Math.min(90, Math.abs(dy) * 0.25);
  const move = inner.animate([
    { transform: "translateY(0) scale(1) rotate(0deg)", opacity: 1, offset: 0 },
    { transform: `translateY(${lift}px) scale(1.08) rotate(-3deg)`, opacity: 1, offset: 0.22 },
    { transform: `translateY(${dy}px) scale(.12) rotate(6deg)`, opacity: 0.9, offset: 1 },
  ], { duration: ms, easing: "cubic-bezier(.5,0,.35,1)", fill: "forwards" });
  move.onfinish = () => {
    outer.remove();
    onLand();
    const pill = target.parentElement;
    pill?.animate([{ transform: "scale(1)" }, { transform: "scale(1.12)" }, { transform: "scale(.97)" }, { transform: "scale(1)" }], { duration: 520, easing: "cubic-bezier(.3,1.4,.5,1)" });
  };
}

function Tile({ p, onAdd, onOpen, inCart = 0, qtyOf = () => 0 }: { p: Product; onOpen?: (id: string) => void; inCart?: number; qtyOf?: (key: string) => number; onAdd: (line: Omit<CartLine, "qty">, from: DOMRect) => void }) {
  const [scent, setScent] = useState(p.scents[0] ?? 0);
  const [size, setSize] = useState(0);
  const [added, setAdded] = useState(false);
  const [open, setOpen] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  const price = Math.round(p.price * 1);
  const stage = useRef<HTMLDivElement>(null);
  const stopHover = useRef<(() => void) | null>(null);
  const hoverOn = () => {
    stopHover.current?.();
    stopHover.current = sfx.hover(p.type === "Candles" ? "flame" : p.type === "Home decor" ? "paper" : "ember");
  };
  const hoverOff = () => { stopHover.current?.(); stopHover.current = null; };
  const keyFor = (sc: number, sz: number) => `${p.id}-${p.scents.length ? sc : 0}-${sz}`;
  const here = qtyOf(keyFor(scent, size));
  const add = () => {
    sfx.tap();
    onAdd({ key: `${p.id}-${p.scents.length ? scent : 0}-${size}`, name: p.name, type: p.type, option: (p.scents.length ? SCENTS[scent].name : p.colour) + " · " + p.sizes[size], price, img: p.img, contain: p.contain }, (stage.current ?? document.body).getBoundingClientRect());
    setAdded(true);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setAdded(false), 1800);
  };
  const summary = (p.scents.length > 0 ? `${["", "One", "Two", "Three", "Four", "Five"][p.scents.length] ?? p.scents.length} ${p.scents.length === 1 ? "fragrance" : "fragrances"}` : p.colour) + " · " + p.sizes.join(" / ");
  return (
    <article className="cp-tile" data-open={open} onKeyDown={(e) => { if (e.key === "Escape") setOpen(false); }}>
      <div className="cp-stage" ref={stage}>
        <a className="cp-media" href={`#/product/${p.id}`} aria-label={p.name} onClick={(e) => { e.preventDefault(); onOpen?.(p.id); }} onMouseEnter={hoverOn} onMouseLeave={hoverOff} onFocus={hoverOn} onBlur={hoverOff}>
          <img className={`cp-img${p.contain ? " cp-contain" : ""}`} src={p.img} alt="" />
          <img className="cp-img cp-alt" src={p.alt} alt="" />
          {p.tag && <span className="cp-tag">{p.tag}</span>}
          {inCart > 0 && <span className="cp-incart" role="status"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>In cart · {inCart}</span>}
          <i className="cp-line" aria-hidden="true" />
        </a>
        <button type="button" className="cp-quick" aria-expanded={open} aria-controls={`panel-${p.id}`} aria-label={`Quick add ${p.name}`} onClick={() => { sfx.tap(); setOpen((v) => !v); }}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
        </button>
        <div className="cp-panel" id={`panel-${p.id}`}>
          {p.scents.length > 0 ? (
            <div className="cp-field">
              <span className="cp-label">Fragrance</span>
              <div className="cp-chips" role="group" aria-label="Fragrance">
                {p.scents.map((i) => (
                  <button type="button" key={i} className="cp-chip" aria-pressed={scent === i} onClick={() => { sfx.tick(i); setScent(i); }}>
                    <i style={{ background: SCENTS[i].color }} aria-hidden="true" />{SCENTS[i].name}{qtyOf(keyFor(i, size)) > 0 && <b className="cp-chip-n" aria-label={`${qtyOf(keyFor(i, size))} in cart`}>{qtyOf(keyFor(i, size))}</b>}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="cp-field">
              <span className="cp-label">Colour</span>
              <p className="cp-spec"><i className="cp-sw" style={{ background: p.colour === "Sand" ? "#D9C4A5" : "#B5653A" }} />{p.colour}</p>
            </div>
          )}
          {p.sizes.length > 1 ? (
            <div className="cp-field">
              <span className="cp-label">Size</span>
              <div className="cp-sizes" role="group" aria-label="Size">
                {p.sizes.map((s, i) => (
                  <button type="button" key={s} className="cp-size" aria-pressed={size === i} onClick={() => { sfx.tick(i + 1); setSize(i); }}>{s}</button>
                ))}
              </div>
            </div>
          ) : (
            <div className="cp-field">
              <span className="cp-label">Size</span>
              <p className="cp-spec">{p.sizes[0]}</p>
            </div>
          )}
          <button type="button" className={`cp-add${added ? " cp-added" : ""}`} onClick={add}>
            <span className="cp-add-a">{here > 0 ? `Add another · ${here} in cart` : "Add to cart"}<span className="cp-sr"> {p.name}, {inr(price)}</span></span>
            <span className="cp-add-done" aria-live="polite">{added ? "Added" : ""}</span>
          </button>
        </div>
      </div>
      <div className="cp-meta">
        <div className="cp-top">
          <span className="cp-type">{p.type}</span>
          <span className="cp-burn">{p.burn}</span>
        </div>
        <div className="cp-namerow"><h3 className="cp-name">{p.name}</h3><span className="cp-price">{inr(price)}</span></div>
        <p className="cp-note">{p.note}</p>
        <p className="cp-sum">{summary}</p>
      </div>
    </article>
  );
}

// Collections page: split header, ritual filter, quick-buy tiles (scent, size, add to cart in the tile), quiet basket nudge.
export default function CollectionsPage({ style, width = 1440, footer, defaultRitual = "All", defaultAdded = 0, persist = false, onOpenProduct }: Props) {
  const [lights] = useLights();
  const [ritual, setRitual] = useState(defaultRitual);
  const [lines, setLines] = useState<CartLine[]>(() => {
    try { const s = !persist ? null : JSON.parse(localStorage.getItem("22n-cart") || "null"); if (Array.isArray(s)) return s.filter((l) => l && typeof l.key === "string" && typeof l.price === "number" && Number.isInteger(l.qty) && l.qty > 0 && typeof l.img === "string"); } catch {}
    return defaultAdded > 0 ? [{ key: "demo", name: "Stone Candle", type: "Candles", option: "Rose · 150 g", price: 650, qty: defaultAdded, img: candle, contain: true }] : [];
  });
  const [cartOpen, setCartOpen] = useState(false);
  useEffect(() => { if (persist) try { localStorage.setItem("22n-cart", JSON.stringify(lines)); } catch {} }, [lines]);
  const count = lines.reduce((n, l) => n + l.qty, 0);
  const total = lines.reduce((n, l) => n + l.qty * l.price, 0);
  const root = useRef<HTMLDivElement>(null);
  const addLine = (l: Omit<CartLine, "qty">, from: DOMRect) => {
    flyToCart(root.current, from, l.img, l.contain, () => {
      if (total < FREE_SHIPPING && total + l.price >= FREE_SHIPPING) window.setTimeout(sfx.bell, 250);
      setLines((ls) => ls.some((x) => x.key === l.key) ? ls.map((x) => x.key === l.key ? { ...x, qty: x.qty + 1 } : x) : [...ls, { ...l, qty: 1 }]);
      window.setTimeout(() => setCartOpen(true), 380);
    }, persist);
  };
  const setQty = (key: string, q: number) => setLines((ls) => q < 1 ? ls.filter((x) => x.key !== key) : ls.map((x) => x.key === key ? { ...x, qty: Math.min(q, 20) } : x));
  const removeLine = (key: string) => setLines((ls) => ls.filter((x) => x.key !== key));
  const [picked, setPicked] = useState<string[]>([]);
  const typesPicked = picked.filter((x) => PRODUCTS.some((p) => p.type === x));
  const scentsPicked = SCENTS.map((sc, i) => (picked.includes(sc.name) ? i : -1)).filter((i) => i >= 0);
  const shown = PRODUCTS.filter((p) => (ritual === "All" || p.rituals.includes(ritual)) && (typesPicked.length === 0 || typesPicked.includes(p.type)) && (scentsPicked.length === 0 || scentsPicked.some((i) => p.scents.includes(i))));
  const left = FREE_SHIPPING - total;
  return (
    <div className="cp" ref={root} style={{ ...style, ...(lights ? {} : NIGHT_PAGE), width }}>
      <div className="cp-navwrap">
      <Navbar style={{ ...style, width }} cartCount={count} onCart={() => { sfx.slide(!cartOpen); setCartOpen((o) => !o); }} />
      <CartDrawer open={cartOpen} lines={lines} freeAt={FREE_SHIPPING} onClose={() => { sfx.slide(false); setCartOpen(false); }} onQty={setQty} onRemove={removeLine} />
      </div>
      <header className="cp-head">
        <div className="cp-head-l">
          <h1 className="cp-title">Light, slowly.</h1>
          <p className="cp-intro">Incense and dhoop, rolled by hand. Candles, poured one at a time. Made in India in small batches, in sandalwood, rose, oud and jasmine, for the hour when the day lets go.</p>
        </div>
      </header>

      <div className="cp-bar">
        <div className="cp-bar-l">
          <FiltersTiles inline defaultOpen={false} picked={picked} onPick={setPicked} />
          <span>Showing {shown.length} of {PRODUCTS.length}</span>
        </div>
        <span className="cp-ship">
          {count === 0 ? "Complimentary shipping above " + inr(FREE_SHIPPING) : left > 0 ? `${inr(left)} from complimentary shipping` : "Complimentary shipping"}
        </span>
      </div>

      <section className="cp-grid" aria-label="Products">
        {shown.length === 0 && (
          <div className="cp-empty" role="status">
            <p className="cp-empty-t">Nothing matches that yet.</p>
            <p className="cp-empty-s">Try fewer filters, or start again.</p>
            <button type="button" className="cp-empty-b" onClick={() => { setPicked([]); setRitual("All"); }}>Clear filters</button>
          </div>
        )}
        {shown.map((p) => (
          <Tile key={p.id} p={p} onAdd={addLine} onOpen={onOpenProduct} qtyOf={(k) => lines.find((l) => l.key === k)?.qty ?? 0} inCart={lines.filter((l) => l.key.startsWith(`${p.id}-`)).reduce((n, l) => n + l.qty, 0)} />
        ))}
      </section>

      {footer}
    </div>
  );
}
