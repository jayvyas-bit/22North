"use client";
import WishHeart from "./WishHeart";
import { Button } from "../ui";
import { inr } from "../lib/money";
import { useLights, NIGHT_PAGE } from "./lights";
import { useEffect, useRef, useState, type ReactNode } from "react";
import "./collections.css";
import Navbar from "./Navbar";
import FiltersTiles from "./Filters";
import { sfx } from "./sound";
import { usePersistedLines } from "./cart";
import { flyToCart } from "./fly";
import { useCatalog, useShop } from "./catalog-context";
import { priceFor, priceRange, type Detail } from "./product-data";
import CartDrawer, { AddedToast, type AddedNote, type CartLine } from "./CartDrawer";
const candle = "/assets/candle-22n.webp";
const cone = "/assets/cone-holder-22n.webp";
const incenseLit = "/assets/incense-lit.webp";
const terracotta = "/assets/terracotta.webp";
const clayWhite = "/assets/clay-white.webp";
const bamboo = "/assets/bamboo.webp";
const potter = "/assets/potter.webp";
const shelves = "/assets/clay-shelves.webp";

type Props = { style?: React.CSSProperties; width?: number; footer?: ReactNode; defaultRitual?: string; defaultAdded?: number; persist?: boolean; onCheckout?: (to?: "bag" | "pay") => void; onOpenProduct?: (id: string) => void };

export type Product = { id: string; slug?: string; type: string; name: string; note: string; price: number; scentPrices?: Record<number, number>; burn: string; sizes: string[]; img: string; alt: string; contain?: boolean; tag?: string; rituals: string[]; scents: number[]; colour?: string };
// One tile per catalogue product, so the collection, the product page and the server price list always agree.
export const toTile = (d: Detail): Product => ({ id: d.id, slug: d.slug, type: d.type, name: d.name, note: d.note, price: d.price, scentPrices: d.scentPrices, burn: d.burnLabel, sizes: [d.size], img: d.cartImg, alt: d.gallery[1]?.src ?? d.gallery[0].src, contain: d.cartContain, tag: d.tag, rituals: d.rituals, scents: d.scents, colour: d.colour });
const RITUALS = ["All", "Morning", "Evening", "Gifting"];



export function Tile({ p, onAdd, onOpen, inCart = 0, qtyOf = () => 0, stock = {} }: { p: Product; stock?: Record<string, number>; onOpen?: (id: string) => void; inCart?: number; qtyOf?: (key: string) => number; onAdd: (line: Omit<CartLine, "qty">, from: DOMRect) => void }) {
  const SCENTS = useShop().fragrances;
  const [scent, setScent] = useState(p.scents[0] ?? 0);
  const [size, setSize] = useState(0);
  const [added, setAdded] = useState(false);
  const [open, setOpen] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  const price = priceFor(p, scent); // follows the fragrance picked on the tile
  const stage = useRef<HTMLDivElement>(null);
  const stopHover = useRef<(() => void) | null>(null);
  const hoverOn = () => {
    stopHover.current?.();
    stopHover.current = sfx.hover(p.type === "Candles" ? "flame" : p.type === "Home decor" ? "paper" : "ember");
  };
  const hoverOff = () => { stopHover.current?.(); stopHover.current = null; };
  const keyFor = (sc: number, sz: number) => `${p.id}-${p.scents.length ? sc : 0}-${sz}`;
  const here = qtyOf(keyFor(scent, size));
  const outAt = (sc: number, sz: number) => stock[keyFor(sc, sz)] === 0;
  const soldOutHere = outAt(scent, size);
  const allOut = (p.scents.length ? p.scents : [0]).every((sc) => p.sizes.every((_, sz) => outAt(sc, sz)));
  const add = (e: React.MouseEvent<HTMLElement>) => {
    if (soldOutHere) return;
    const b = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty("--ax", `${e.clientX - b.left}px`); e.currentTarget.style.setProperty("--ay", `${e.clientY - b.top}px`);
    sfx.tap();
    onAdd({ key: `${p.id}-${p.scents.length ? scent : 0}-${size}`, name: p.name, type: p.type, option: (p.scents.length ? SCENTS[scent].name : p.colour) + ", " + p.sizes[size], price, img: p.img, contain: p.contain }, (stage.current ?? document.body).getBoundingClientRect());
    setAdded(true);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setAdded(false), 1800);
  };
  const summary = (p.scents.length > 0 ? `${["", "One", "Two", "Three", "Four", "Five"][p.scents.length] ?? p.scents.length} ${p.scents.length === 1 ? "fragrance" : "fragrances"}` : p.colour) + ", " + p.sizes.join(" / ");
  return (
    <article className="cp-tile" data-out={allOut || undefined} data-open={open} onKeyDown={(e) => { if (e.key === "Escape") setOpen(false); }}>
      <div className="cp-stage" ref={stage}>
        <WishHeart slug={p.slug} name={p.name} className="wh--tile" />
        <a className="cp-media" href={p.slug ? `/products/${p.slug}` : `#/product/${p.id}`} aria-label={[p.name, allOut ? "Sold out" : p.tag, inCart > 0 ? `${inCart} in cart` : ""].filter(Boolean).join(", ")} onClick={(e) => { if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return; e.preventDefault(); onOpen?.(p.id); }} onMouseMove={(e) => { const r = e.currentTarget.getBoundingClientRect(); e.currentTarget.style.setProperty("--mx", String((e.clientX - r.left) / r.width - 0.5)); e.currentTarget.style.setProperty("--my", String((e.clientY - r.top) / r.height - 0.5)); }} onMouseEnter={hoverOn} onMouseLeave={(e) => { e.currentTarget.style.setProperty("--mx", "0"); e.currentTarget.style.setProperty("--my", "0"); hoverOff(); }} onFocus={hoverOn} onBlur={hoverOff}>
          <img className="cp-img cp-alt" src={p.alt} alt="" loading="lazy" decoding="async" />
          <img className={`cp-img cp-prod${p.contain ? " cp-contain" : ""}`} src={p.img} alt="" />
          {allOut ? <span className="cp-tag cp-soldout">Sold out</span> : p.tag && <span className="cp-tag">{p.tag}</span>}
          {inCart > 0 && <span className="cp-incart" role="status"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>{inCart}<span className="cp-incart-t"> in cart</span></span>}
          <i className="cp-line" aria-hidden="true" />
        </a>
        {!allOut && <button type="button" className="cp-quick" aria-expanded={open} aria-controls={`panel-${p.id}`} aria-label={`Quick add ${p.name}`} onClick={() => { sfx.tap(); setOpen((v) => !v); }}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
        </button>}
        {!allOut && <div className="cp-panel" id={`panel-${p.id}`}>
          {p.scents.length > 0 ? (
            <div className="cp-field">
              <span className="cp-label">Fragrance</span>
              <div className="cp-chips" role="group" aria-label="Fragrance">
                {p.scents.map((i) => (
                  <button type="button" key={i} className="cp-chip" aria-pressed={scent === i} onClick={() => { sfx.tick(i); setScent(i); }}>
                    <i style={{ background: SCENTS[i].color }} aria-hidden="true" />{SCENTS[i].name}{outAt(i, size) && <small className="cp-chip-out">Sold out</small>}{qtyOf(keyFor(i, size)) > 0 && <b className="cp-chip-n" aria-label={`${qtyOf(keyFor(i, size))} in cart`}>{qtyOf(keyFor(i, size))}</b>}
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
          <Button size="sm" className={`cp-add${added ? " cp-added" : ""}`} onClick={add} disabled={soldOutHere}>
            <span className="cp-add-a">{soldOutHere ? "Sold out" : here > 0 ? `Add another (${here} in cart)` : "Add to cart"}<span className="cp-sr"> {p.name}, {inr(price)}</span></span>
            <span className="cp-add-done" aria-live="polite">{added ? "Added" : ""}</span>
          </Button>
        </div>}
      </div>
      <div className="cp-meta">
        <div className="cp-top">
          <span className="cp-type">{p.type}</span>
          <span className="cp-burn">{p.burn}</span>
        </div>
        <div className="cp-namerow"><h2 className="cp-name">{p.name}</h2><span className="cp-price">{inr(price)}</span></div>
        <p className="cp-note">{p.note}</p>
        {allOut
          ? <a className="cp-sum cp-notify" href={p.slug ? `/products/${p.slug}` : `#/product/${p.id}`} onClick={(e) => { if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return; e.preventDefault(); onOpen?.(p.id); }}>Sold out — email me when it’s back</a>
          : <p className="cp-sum">{summary}</p>}
      </div>
    </article>
  );
}

// Collections page: split header, ritual filter, quick-buy tiles (scent, size, add to cart in the tile), quiet basket nudge.
export default function CollectionsPage({ style, width = 1440, footer, defaultRitual = "All", defaultAdded = 0, persist = false, onOpenProduct, onCheckout }: Props) {
  const PRODUCTS = useCatalog().map(toTile);
  const { freeShippingRupees: FREE_SHIPPING, fragrances: SCENTS } = useShop();
  const [lights] = useLights();
  const [ritual, setRitual] = useState(defaultRitual);
  const [lines, setLines] = usePersistedLines(persist, defaultAdded > 0 ? [{ key: "demo", name: "Stone Candle", type: "Candles", option: "Rose, 150 g", price: 650, qty: defaultAdded, img: candle, contain: true }] : []);
  const [stock, setStock] = useState<Record<string, number>>({});
  // The grid waits for stock (or 2.5s) before it shows, so sold-out pieces are never seen at the top and then jump to the end. The last answer is kept for the tab, so later visits are instant.
  const [stockReady, setStockReady] = useState(false);
  useEffect(() => {
    try { const c = sessionStorage.getItem("22n-stock"); if (c) { setStock(JSON.parse(c)); setStockReady(true); } } catch { /* storage blocked */ }
    const t = window.setTimeout(() => setStockReady(true), 2500);
    fetch("/api/stock").then((r) => r.ok ? r.json() : {}).then((d) => { setStock(d); try { sessionStorage.setItem("22n-stock", JSON.stringify(d)); } catch { /* storage blocked */ } }).catch(() => {}).finally(() => { window.clearTimeout(t); setStockReady(true); });
    return () => window.clearTimeout(t);
  }, []);
  const [cartOpen, setCartOpen] = useState(false);
  const [note, setNote] = useState<AddedNote>(null);
  const count = lines.reduce((n, l) => n + l.qty, 0);
  const total = lines.reduce((n, l) => n + l.qty * l.price, 0);
  const root = useRef<HTMLDivElement>(null);
  const addLine = (l: Omit<CartLine, "qty">, from: DOMRect) => {
    // The line is added at once so it is saved even if the shopper leaves straight away; the animation, bell and toast follow when it lands.
    setLines((ls) => ls.some((x) => x.key === l.key) ? ls.map((x) => x.key === l.key ? { ...x, qty: x.qty + 1 } : x) : [...ls, { ...l, qty: 1 }]);
    flyToCart(root.current, from, l.img, l.contain, () => {
      if (total < FREE_SHIPPING && total + l.price >= FREE_SHIPPING) window.setTimeout(sfx.bell, 250);
      setNote({ id: Date.now(), text: `Added: ${l.name}` });
    }, persist);
  };
  const setQty = (key: string, q: number) => setLines((ls) => q < 1 ? ls.filter((x) => x.key !== key) : ls.map((x) => x.key === key ? { ...x, qty: Math.min(q, 20) } : x));
  const removeLine = (key: string) => setLines((ls) => ls.filter((x) => x.key !== key));
  const [picked, setPicked] = useState<string[]>([]);
  useEffect(() => { if (!persist) return; try { const t = new URLSearchParams(window.location.search).get("type"); if (t && PRODUCTS.some((p) => p.type === t)) setPicked([t]); } catch { /* no window */ } }, [persist]);
  const typesPicked = picked.filter((x) => PRODUCTS.some((p) => p.type === x));
  const scentsPicked = SCENTS.map((sc, i) => (picked.includes(sc.name) ? i : -1)).filter((i) => i >= 0);
  const shown = PRODUCTS.filter((p) => (ritual === "All" || p.rituals.includes(ritual)) && (typesPicked.length === 0 || typesPicked.includes(p.type)) && (scentsPicked.length === 0 || scentsPicked.some((i) => p.scents.includes(i))));
  const isOut = (p: Product) => (p.scents.length ? p.scents : [0]).every((sc) => p.sizes.every((_, sz) => stock[`${p.id}-${sc}-${sz}`] === 0));
  const ordered = [...shown.filter((p) => !isOut(p)), ...shown.filter(isOut)]; // sold out goes last, same order otherwise
  const left = FREE_SHIPPING - total;
  return (
    <div className="cp" ref={root} style={{ ...style, ...(lights ? {} : NIGHT_PAGE), width }}>
      <div className="cp-navwrap">
      <Navbar style={{ ...style, width }} cartCount={count} onCart={() => { sfx.slide(!cartOpen); setCartOpen((o) => !o); }} />
      <AddedToast note={note} onDone={() => setNote(null)} onView={() => { setNote(null); sfx.slide(true); setCartOpen(true); }} />
      <CartDrawer onCheckout={onCheckout} open={cartOpen} lines={lines} onClose={() => { sfx.slide(false); setCartOpen(false); }} onQty={setQty} onRemove={removeLine} onRestore={(l, i) => setLines((ls) => ls.some((x) => x.key === l.key) ? ls : [...ls.slice(0, Math.max(0, i)), l, ...ls.slice(Math.max(0, i))])} />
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
          <span>{shown.length === PRODUCTS.length ? `${PRODUCTS.length} pieces` : `Showing ${shown.length} of ${PRODUCTS.length}`}</span>
        </div>
        <span className="cp-ship">
          {count === 0 ? "Free shipping at " + inr(FREE_SHIPPING) + " or more" : left > 0 ? `Add ${inr(left)} more for free shipping` : "Free shipping unlocked"}
        </span>
      </div>

      <section className="cp-grid" aria-label="Products" data-pending={stockReady ? undefined : true}>
        {shown.length === 0 && (
          <div className="cp-empty" role="status">
            <p className="cp-empty-t">Nothing matches that yet.</p>
            <p className="cp-empty-s">Try fewer filters, or start again.</p>
            <button type="button" className="cp-empty-b" onClick={() => { setPicked([]); setRitual("All"); }}>Clear filters</button>
          </div>
        )}
        {ordered.map((p) => (
          <Tile key={p.id} p={p} stock={stock} onAdd={addLine} onOpen={onOpenProduct} qtyOf={(k) => lines.find((l) => l.key === k)?.qty ?? 0} inCart={lines.filter((l) => l.key.startsWith(`${p.id}-`) && stock[l.key] !== 0).reduce((n, l) => n + l.qty, 0)} />
        ))}
      </section>

      {footer}
    </div>
  );
}
