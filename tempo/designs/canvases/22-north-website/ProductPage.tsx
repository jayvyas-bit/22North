import { useEffect, useRef, useState, type ReactNode } from "react";
import "./product-page.css";
import Navbar from "./Navbar";
import CartDrawer, { type CartLine } from "./CartDrawer";
import { sfx } from "./sound";
import candle from "./assets/candle-22n.png";
import cone from "./assets/cone-holder-22n.png";
import incenseLit from "./assets/incense-lit.jpg";
import terracotta from "./assets/terracotta.jpg";
import clayWhite from "./assets/clay-white.jpg";
import potter from "./assets/potter.jpg";
import shelves from "./assets/clay-shelves.jpg";
import flowers from "./assets/flowers-ritual.jpg";

type Props = { style?: React.CSSProperties; width?: number; footer?: ReactNode; defaultAdded?: number };

// The page takes its colour from the chosen scent: a deep panel and a soft glow behind the candle.
const TONES: Record<number, { panel: string; glow: [string, string, string] }> = {
  0: { panel: "#5E4328", glow: ["#F6DDB8", "#DDB27A", "#B98B5A"] },
  1: { panel: "#283268", glow: ["#E4E8F6", "#AEB8DE", "#7B88BF"] },
  2: { panel: "#3B2A20", glow: ["#D9C2A3", "#9A7A58", "#5A4636"] },
  3: { panel: "#6E5A12", glow: ["#FFF0B0", "#F7D063", "#EBB02F"] },
  4: { panel: "#3F4A38", glow: ["#DCE2CB", "#AAB58F", "#7C8466"] },
};
// Line icon of what each fragrance is made from (24px, same stroke family as the rest of the site).
const petals = (n: number) => Array.from({ length: n }, (_, k) => <path key={k} transform={`rotate(${(360 / n) * k} 12 12)`} d="M12 11C10.5 9 10.5 5.8 12 3.4c1.5 2.4 1.5 5.6 0 7.6z" />);
function ScentIcon({ id }: { id: number }) {
  const g = (() => {
    switch (id) {
      case 1: return <><path d="M12 22.5V7" /><path d="M12 2.6c1 1.2 1 2.8 0 4.2-1-1.4-1-3-0-4.2z" /><path d="M12 10.5c-2-.2-3.3-1.3-3.7-3.1 2-.1 3.4 1 3.7 3.1z" /><path d="M12 10.5c2-.2 3.3-1.3 3.7-3.1-2-.1-3.4 1-3.7 3.1z" /><path d="M12 15.5c-1.2-3-3.8-4.4-6.6-3.9.5 2.9 3.2 4.4 6.6 3.9z" /><path d="M12 20c1.2-3 3.8-4.4 6.6-3.9-.5 2.9-3.2 4.4-6.6 3.9z" /></>;
      case 3: return <>{Array.from({length:5},(_,k)=><path key={k} transform={`rotate(${72*k} 12 12)`} d="M12 12.2C8.8 10.8 8.2 6.2 10.8 3.2c2.8.6 4 4 1.2 9z" />)}<circle cx="12" cy="12" r=".8" /></>;
      case 0: return <><path d="M4 9.5c0-1.1.9-2 2-2h11.5l2 2v5l-2 2H6c-1.1 0-2-.9-2-2z" /><path d="M17.5 7.5l2 2-2 2-2-2z" /><path d="M8 12h5" /></>;
      case 2: return <><path d="M5 14.5l2.6-6.2 5-2.3 5.2 3 1.4 5-4 4.2-6.2.2z" /><path d="M9 13.5l3-2.5 3 1.8" /></>;
      default: return <><path d="M12 21V8" /><path d="M12 21c0-6-4-9.5-7-14.5" /><path d="M12 21c0-5 3-9 7-13" /><path d="M8.5 21c-.4-3-1.8-5-4-7" /></>;
    }
  })();
  return <svg className="pp-sc" viewBox="0 0 24 24" aria-hidden="true">{g}</svg>;
}

const SCENTS = [
  { name: "Sandalwood", color: "#B98B5A", note: "Warm, creamy, slow" },
  { name: "The White Hour", color: "#C98F8A", note: "Tuberose, White musk" },
  { name: "Oud", color: "#5A4636", note: "Deep, resinous, dark" },
  { name: "The Temple", color: "#DCC57A", note: "Night flowers, clean" },
  { name: "Vetiver", color: "#7C8466", note: "Cool earth after rain" },
];
const SCENT_IDS = [1, 3];
const PRICE = 950;
const FREE_SHIPPING = 599;
const inr = (n: number) => "₹" + n.toLocaleString("en-IN");

const GALLERY = [
  { src: candle, alt: "Stone Candle, front", contain: true },
  { src: clayWhite, alt: "The stone vessel on a shelf" },
  { src: flowers, alt: "Stone Candle lit beside flowers" },
];

const MORE = [
  { name: "Morning Sandal", type: "Incense", price: 450, img: incenseLit },
  { name: "Temple Dhoop", type: "Dhoop", price: 540, img: terracotta },
  { name: "Cone Dhoop", type: "Dhoop cones", price: 490, img: cone, contain: true },
  { name: "Clay Vessel", type: "Home decor", price: 1200, img: clayWhite },
  { name: "Terracotta Jar", type: "Home decor", price: 1400, img: shelves },
  { name: "Brass Snuffer", type: "Home decor", price: 650, img: potter },
];
// Product details, after Palmer: one pinned-height horizontal track (hero split, editorial photo, product grid).
export default function ProductPage({ style, width = 1440, footer, defaultAdded = 0 }: Props) {
  const [lines, setLines] = useState<CartLine[]>(() => defaultAdded > 0 ? [{ key: "demo", name: "Stone Candle", type: "Candles", option: "Rose · 150 g", price: PRICE, qty: defaultAdded, img: candle, contain: true }] : []);
  const [cartOpen, setCartOpen] = useState(false);
  const [scent, setScent] = useState(SCENT_IDS[0]);
  const [shot, setShot] = useState(0);
  const [added, setAdded] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  const track = useRef<HTMLDivElement>(null);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  // Vertical wheel scrolls the story sideways; at either end it hands back to the page.
  useEffect(() => {
    const el = track.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaY) <= Math.abs(e.deltaX) || e.ctrlKey) return;
      const max = el.scrollWidth - el.clientWidth;
      if (max <= 1) return;
      const dy = e.deltaMode === 1 ? e.deltaY * 32 : e.deltaY;
      const next = el.scrollLeft + dy;
      if ((dy > 0 && el.scrollLeft >= max - 1) || (dy < 0 && el.scrollLeft <= 0)) return;
      e.preventDefault();
      el.scrollLeft = Math.max(0, Math.min(max, next));
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, []);
  const count = lines.reduce((n, l) => n + l.qty, 0);

  const add = () => {
    sfx.tap();
    const key = `p1-${scent}-0`;
    setLines((ls) => ls.some((x) => x.key === key) ? ls.map((x) => x.key === key ? { ...x, qty: Math.min(x.qty + 1, 20) } : x) : [...ls, { key, name: "Stone Candle", type: "Candles", option: SCENTS[scent].name + " · 150 g", price: PRICE, qty: 1, img: candle, contain: true }]);
    setAdded(true);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setAdded(false), 1800);
    window.setTimeout(() => setCartOpen(true), 300);
  };
  const here = lines.find((x) => x.key === `p1-${scent}-0`)?.qty ?? 0;
  const step = (d: number) => { sfx.tick(d > 0 ? 2 : 1); setShot((i) => (i + d + GALLERY.length) % GALLERY.length); };

  return (
    <div className="pp" style={{ ...style, width }}>
      <div className="pp-navwrap">
        <Navbar style={{ ...style, width }} cartCount={count} onCart={() => { sfx.slide(!cartOpen); setCartOpen((o) => !o); }} />
        <CartDrawer open={cartOpen} lines={lines} freeAt={FREE_SHIPPING} onClose={() => { sfx.slide(false); setCartOpen(false); }} onQty={(k, q) => setLines((ls) => q < 1 ? ls.filter((x) => x.key !== k) : ls.map((x) => x.key === k ? { ...x, qty: Math.min(q, 20) } : x))} onRemove={(k) => setLines((ls) => ls.filter((x) => x.key !== k))} />
      </div>

      <div className="pp-zone" style={{ "--sc": TONES[scent].panel, "--g1": TONES[scent].glow[0], "--g2": TONES[scent].glow[1], "--g3": TONES[scent].glow[2] } as React.CSSProperties}>
        <div className="pp-track" ref={track} tabIndex={0} role="region" aria-label="Stone Candle. Scroll sideways for more">
          {/* 1 · hero split */}
          <section className="pp-hero" aria-label="Stone Candle">
            <div className="pp-hero-l">
              <img key={shot} className={`pp-shot${GALLERY[shot].contain ? " pp-contain" : ""}`} src={GALLERY[shot].src} alt={GALLERY[shot].alt} />
              <div className="pp-gal" role="group" aria-label="Product photos">
                <span className="pp-count" aria-live="polite" aria-label={`Photo ${shot + 1} of ${GALLERY.length}`}>
                  <span className="pp-num" key={shot}>{String(shot + 1).padStart(2, "0")} — {String(GALLERY.length).padStart(2, "0")}</span>
                  <i className="pp-bar" aria-hidden="true"><b style={{ width: `${100 / GALLERY.length}%`, transform: `translateX(${shot * 100}%)` }} /></i>
                </span>
                <button type="button" aria-label="Previous photo" onClick={() => step(-1)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 12H3M8.5 7.5 3.5 12l5 4.5" /></svg></button>
                <button type="button" aria-label="Next photo" onClick={() => step(1)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 12h18M15.5 7.5l5 4.5-5 4.5" /></svg></button>
              </div>
            </div>
            <div className="pp-hero-r">
              <h1 className="pp-name text-[96px] leading-[var(--tw-leading,_var(--text-8xl--line-height,_1)_)]">Reusable Candle</h1>
              <p className="pp-tag">Poured by hand into stone, for the hour when the day lets go.</p>

              <div className="pp-buy">
                <p className="pp-price">{inr(PRICE)}<span> · inclusive of taxes</span></p>
                <p className="pp-lbl" aria-hidden="true">Fragrance</p>
                <div className="pp-chips" role="group" aria-label="Fragrance">
                  {SCENT_IDS.map((i) => (
                    <button type="button" key={i} className="pp-chip" aria-pressed={scent === i} onClick={() => { sfx.tick(i); setScent(i); }}>
                      <span className="pp-ico"><ScentIcon id={i} /></span><span className="pp-ct"><b>{SCENTS[i].name}</b><small>{SCENTS[i].note}</small></span>
                    </button>
                  ))}
                </div>
                <button type="button" className={`pp-add${added ? " pp-added" : ""}`} onClick={add}>{added ? "Added" : here > 0 ? `Add another · ${here} in cart` : "Add to cart"}</button>
              </div>

              <div className="pp-specs">
                <h2 className="pp-h3">Specifications</h2>
                <dl>
                  <div><dt>Burn time</dt><dd>30 hours</dd></div>
                  <div><dt>Weight</dt><dd>150 g</dd></div>
                  <div><dt>Wax</dt><dd>Soy and beeswax</dd></div>
                  <div><dt>Fragrance</dt><dd>{SCENTS[scent].name}</dd></div>
                </dl>
              </div>
              <div className="pp-detail"><img src={clayWhite} alt="" /></div>
            </div>
          </section>

          {/* 2 · story and details */}
          <section className="pp-story" aria-labelledby="pp-st">
            <div className="pp-story-main">
              <h2 id="pp-st" className="pp-story-h">Made slowly, in small batches.</h2>
              <p className="pp-story-p">Each Stone Candle is cast by hand in a mineral vessel that is shaped, cured and carved with a row of hand-cut marks. We pour soy and beeswax at low heat so the scent stays soft and the flame burns clean and even.</p>
              <p className="pp-story-p">Once the candle is finished, the vessel is yours to keep: wash it out and use it for incense, flowers or small things on a shelf.</p>
            </div>
            <dl className="pp-story-d">
              <div><dt>Notes</dt><dd>{scent === 1 ? "Damask rose, soft musk, a trace of sandalwood." : "Night jasmine, green tea leaf, warm amber."}</dd></div>
              <div><dt>How to burn</dt><dd>Trim the wick to 5 mm. Let the first burn run 2 to 3 hours so the wax melts edge to edge.</dd></div>
              <div><dt>Care</dt><dd>Keep away from drafts and children. Never burn for more than 4 hours at a time.</dd></div>
              <div><dt>Shipping</dt><dd>Ships in 2 to 3 days. Free above ₹599.</dd></div>
            </dl>
          </section>

          {/* 3 · full-bleed editorial photo */}
          <figure className="pp-edit"><img src={flowers} alt="Stone Candle lit beside flowers on an altar" /></figure>

          {/* 4 · products from the range */}
          <section className="pp-prods" aria-labelledby="pp-mt">
            <h2 id="pp-mt" className="pp-h3 pp-prods-h">From the same hands</h2>
            <div className="pp-grid">
              {MORE.map((m) => (
                <a className="pp-card" href="#" key={m.name} aria-label={`${m.name}, ${inr(m.price)}`}>
                  <span className="pp-box">
                    <img className={m.contain ? "pp-contain" : ""} src={m.img} alt="" />
                    <svg className="pp-open" viewBox="0 0 24 24" aria-hidden="true"><path d="M14 4h6v6M20 4l-7 7M10 20H4v-6M4 20l7-7" /></svg>
                  </span>
                  <span className="pp-cap"><span>{m.name}</span><span>{inr(m.price)}</span></span>
                </a>
              ))}
            </div>
          </section>
        </div>
      </div>

      {footer}
    </div>
  );
}
