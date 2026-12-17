import { useRef, useState, type ReactNode } from "react";
import "./collections.css";
import Navbar from "./Navbar";
import FiltersTiles from "./Filters";
import { sfx } from "./sound";
import candle from "./assets/candle-22n.png";
import cone from "./assets/cone-holder-22n.png";
import incenseLit from "./assets/incense-lit.jpg";
import terracotta from "./assets/terracotta.jpg";
import clayWhite from "./assets/clay-white.jpg";
import bamboo from "./assets/bamboo.jpg";
import potter from "./assets/potter.jpg";
import shelves from "./assets/clay-shelves.jpg";

type Props = { style?: React.CSSProperties; width?: number; footer?: ReactNode; defaultRitual?: string; defaultAdded?: number };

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

function Tile({ p, onAdd }: { p: Product; onAdd: (amount: number) => void }) {
  const [scent, setScent] = useState(p.scents[0] ?? 0);
  const [size, setSize] = useState(0);
  const [added, setAdded] = useState(false);
  const [open, setOpen] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  const price = Math.round(p.price * 1);
  const stopHover = useRef<(() => void) | null>(null);
  const hoverOn = () => {
    stopHover.current?.();
    stopHover.current = sfx.hover(p.type === "Candles" ? "flame" : p.type === "Home decor" ? "paper" : "ember");
  };
  const hoverOff = () => { stopHover.current?.(); stopHover.current = null; };
  const add = () => {
    sfx.tap();
    onAdd(price);
    setAdded(true);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setAdded(false), 1800);
  };
  const summary = (p.scents.length > 0 ? `${["", "One", "Two", "Three", "Four", "Five"][p.scents.length] ?? p.scents.length} ${p.scents.length === 1 ? "fragrance" : "fragrances"}` : p.colour) + " · " + p.sizes.join(" / ");
  return (
    <article className="cp-tile" data-open={open} onKeyDown={(e) => { if (e.key === "Escape") setOpen(false); }}>
      <div className="cp-stage">
        <a className="cp-media" href="#" aria-label={p.name} onMouseEnter={hoverOn} onMouseLeave={hoverOff} onFocus={hoverOn} onBlur={hoverOff}>
          <img className={`cp-img${p.contain ? " cp-contain" : ""}`} src={p.img} alt="" />
          <img className="cp-img cp-alt" src={p.alt} alt="" />
          {p.tag && <span className="cp-tag">{p.tag}</span>}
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
                    <i style={{ background: SCENTS[i].color }} aria-hidden="true" />{SCENTS[i].name}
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
            <span className="cp-add-a">Add to cart<span className="cp-sr"> {p.name}, {inr(price)}</span></span>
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
export default function CollectionsPage({ style, width = 1440, footer, defaultRitual = "All", defaultAdded = 0 }: Props) {
  const [ritual, setRitual] = useState(defaultRitual);
  const [count, setCount] = useState(defaultAdded);
  const [total, setTotal] = useState(defaultAdded * 650);
  const [picked, setPicked] = useState<string[]>([]);
  const typesPicked = picked.filter((x) => PRODUCTS.some((p) => p.type === x));
  const scentsPicked = SCENTS.map((sc, i) => (picked.includes(sc.name) ? i : -1)).filter((i) => i >= 0);
  const shown = PRODUCTS.filter((p) => (ritual === "All" || p.rituals.includes(ritual)) && (typesPicked.length === 0 || typesPicked.includes(p.type)) && (scentsPicked.length === 0 || scentsPicked.some((i) => p.scents.includes(i))));
  const left = FREE_SHIPPING - total;
  return (
    <div className="cp" style={{ ...style, width }}>
      <Navbar style={{ ...style, width }} cartCount={count} />
      <header className="cp-head">
        <div className="cp-head-l">
          <h1 className="cp-title">Made to be lit</h1>
          <p className="cp-intro">Sandalwood, rose, oud and jasmine, rolled and poured by hand in India. Light one, and the room slows down.</p>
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
        {shown.map((p) => (
          <Tile key={p.id} p={p} onAdd={(amt) => { if (total < FREE_SHIPPING && total + amt >= FREE_SHIPPING) window.setTimeout(sfx.bell, 300); setCount((c) => c + 1); setTotal((t) => t + amt); }} />
        ))}
      </section>

      <div className="cp-nudge" data-on={count > 0}>
        {count > 0 ? "Add one more piece and we will gift-wrap your order, complimentary." : ""}
      </div>

      {footer}
    </div>
  );
}
