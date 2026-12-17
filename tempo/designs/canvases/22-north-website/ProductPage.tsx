import DeliveryCheck from "./DeliveryCheck";
import { useLights, NIGHT_PAGE } from "./lights";
import { useEffect, useRef, useState, type ReactNode } from "react";
import "./product-page.css";
import Navbar from "./Navbar";
import CartDrawer, { AddedToast, type AddedNote, type CartLine } from "./CartDrawer";
import { sfx } from "./sound";
import { flyToCart } from "./fly";
import candle from "./assets/candle-22n.webp";
import cone from "./assets/cone-holder-22n.webp";
import incenseLit from "./assets/incense-lit.jpg";
import terracotta from "./assets/terracotta.jpg";
import clayWhite from "./assets/clay-white.jpg";
import potter from "./assets/potter.jpg";
import shelves from "./assets/clay-shelves.jpg";
import flowers from "./assets/flowers-ritual.jpg";

type Props = { style?: React.CSSProperties; width?: number; footer?: ReactNode; defaultAdded?: number; persist?: boolean; onHome?: () => void; stockLeft?: number };

// The page takes its colour from the chosen scent: a deep panel and a soft glow behind the candle.
const TONES: Record<number, { panel: string; glow: [string, string, string] }> = {
  0: { panel: "#5E4328", glow: ["#F6DDB8", "#DDB27A", "#B98B5A"] },
  1: { panel: "#283268", glow: ["#E4E8F6", "#AEB8DE", "#7B88BF"] },
  2: { panel: "#3B2A20", glow: ["#D9C2A3", "#9A7A58", "#5A4636"] },
  3: { panel: "#5B2F26", glow: ["#F6E4C9", "#E8935A", "#B9552F"] },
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
  { src: candle, alt: "Stone Candle, front", label: "The vessel", contain: true },
  { src: clayWhite, alt: "The stone vessel on a shelf", label: "On the shelf" },
  { src: flowers, alt: "Stone Candle lit beside flowers", label: "Lit" },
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
export default function ProductPage({ style, width = 1440, footer, defaultAdded = 0, persist = false, onHome, stockLeft }: Props) {
  const [lights] = useLights();
  const [lines, setLines] = useState<CartLine[]>(() => { try { const s = !persist ? null : JSON.parse(localStorage.getItem("22n-cart") || "null"); if (Array.isArray(s)) return s.filter((l) => l && typeof l.key === "string" && typeof l.price === "number" && Number.isInteger(l.qty) && l.qty > 0 && typeof l.img === "string"); } catch {} return defaultAdded > 0 ? [{ key: "demo", name: "Stone Candle", type: "Candles", option: "Rose, 150 g", price: PRICE, qty: defaultAdded, img: candle, contain: true }] : []; });
  useEffect(() => { if (persist) try { localStorage.setItem("22n-cart", JSON.stringify(lines)); } catch {} }, [lines]);
  const [cartOpen, setCartOpen] = useState(false);
  const [note, setNote] = useState<AddedNote>(null);
  const [scent, setScent] = useState(SCENT_IDS[0]);
  const left = stockLeft; // undefined = made to order
  const soldOut = left === 0;
  const [shot, setShot] = useState(0);
  const track = useRef<HTMLDivElement>(null);
  const page = useRef<HTMLDivElement>(null);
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
  // Editorial photo: image drifts sideways as its panel crosses the viewport (--ep 0 = entering, 1 = left).
  useEffect(() => {
    const el = track.current;
    const fig = el?.querySelector<HTMLElement>(".pp-edit");
    if (!el || !fig) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let raf = 0;
    const update = () => {
      raf = 0;
      if (reduce) { fig.style.setProperty("--ep", "1"); return; }
      const tr = el.getBoundingClientRect(), fr = fig.getBoundingClientRect();
      const p = (tr.right - fr.left) / (tr.width + fr.width);
      fig.style.setProperty("--ep", String(Math.max(0, Math.min(1, p))));
    };
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(update); };
    update();
    el.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => { el.removeEventListener("scroll", onScroll); window.removeEventListener("resize", onScroll); if (raf) cancelAnimationFrame(raf); };
  }, []);
  const count = lines.reduce((n, l) => n + l.qty, 0);

  const add = () => {
    sfx.tap();
    const key = `p1-${scent}-0`;
    setLines((ls) => ls.some((x) => x.key === key) ? ls.map((x) => x.key === key ? { ...x, qty: Math.min(x.qty + 1, 20) } : x) : [...ls, { key, name: "Stone Candle", type: "Candles", option: SCENTS[scent].name + ", 150 g", price: PRICE, qty: 1, img: candle, contain: true }]);
    const from = heroL.current?.querySelector(".pp-shot.on, .pp-shot")?.getBoundingClientRect() ?? heroL.current?.getBoundingClientRect();
    flyToCart(page.current, from ?? new DOMRect(300, 300, 200, 200), candle, true, () => setNote({ id: Date.now(), text: `Added · Stone Candle, ${SCENTS[scent].name}` }), persist);
  };
  const qtyOf = (id: number) => lines.find((x) => x.key === `p1-${id}-0`)?.qty ?? 0;
  const here = qtyOf(scent);
  const bump = (d: number) => { sfx.tap(); const key = `p1-${scent}-0`; setLines((ls) => ls.flatMap((x) => x.key !== key ? [x] : x.qty + d <= 0 ? [] : [{ ...x, qty: Math.min(x.qty + d, 20) }])); };
  const heroL = useRef<HTMLDivElement>(null);
  const curSide = useRef(1);
  // Pointer over the photo: a small hairline label follows it ("Prev" on the left half, "Next" on the right); click turns the photo.
  const moveCur = (e: React.MouseEvent<HTMLDivElement>) => {
    const el = heroL.current; if (!el) return;
    const r = el.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
    const side = x > r.width / 2 ? 1 : -1;
    const over = (e.target as HTMLElement).closest(".pp-gal");
    if (curSide.current !== side) { curSide.current = side; el.querySelector(".pp-cur")!.textContent = side > 0 ? "Next" : "Prev"; }
    el.style.setProperty("--cx", x + "px"); el.style.setProperty("--cy", y + "px");
    if (over) el.removeAttribute("data-cur"); else el.setAttribute("data-cur", "1");
  };
  const step = (d: number) => { sfx.tick(d > 0 ? 2 : 1); setShot((i) => (i + d + GALLERY.length) % GALLERY.length); };

  return (
    <div className="pp" ref={page} style={{ ...style, ...(lights ? {} : NIGHT_PAGE), width }}>
      <div className="pp-navwrap">
        <Navbar style={{ ...style, width }} onHome={onHome} cartCount={count} onCart={() => { sfx.slide(!cartOpen); setCartOpen((o) => !o); }} />
        <AddedToast note={note} onDone={() => setNote(null)} onView={() => { setNote(null); sfx.slide(true); setCartOpen(true); }} />
        <CartDrawer open={cartOpen} lines={lines} freeAt={FREE_SHIPPING} onClose={() => { sfx.slide(false); setCartOpen(false); }} onQty={(k, q) => setLines((ls) => q < 1 ? ls.filter((x) => x.key !== k) : ls.map((x) => x.key === k ? { ...x, qty: Math.min(q, 20) } : x))} onRemove={(k) => setLines((ls) => ls.filter((x) => x.key !== k))} />
      </div>

      <div className="pp-zone" style={{ "--sc": TONES[scent].panel, "--g1": TONES[scent].glow[0], "--g2": TONES[scent].glow[1], "--g3": TONES[scent].glow[2] } as React.CSSProperties}>
        <div className="pp-track" ref={track} tabIndex={0} role="region" aria-label="Stone Candle. Scroll sideways for more">
          {/* 1 · hero split */}
          <section className="pp-hero" aria-label="Stone Candle">
            <div className="pp-hero-l" ref={heroL} onMouseMove={moveCur} onMouseLeave={() => heroL.current?.removeAttribute("data-cur")} onClick={(e) => { if (!(e.target as HTMLElement).closest(".pp-gal")) step(curSide.current); }}>
              <img key={shot} className={`pp-shot${GALLERY[shot].contain ? " pp-contain" : ""}`} src={GALLERY[shot].src} alt={GALLERY[shot].alt} />
              <span className="pp-cur" aria-hidden="true">{curSide.current > 0 ? "Next" : "Prev"}</span>
              <div className="pp-gal" role="group" aria-label="Product photos">
                {GALLERY.map((g, i) => (
                  <button key={g.label} type="button" className={i === shot ? "on" : ""} aria-pressed={i === shot} onClick={() => { sfx.tick(i > shot ? 2 : 1); setShot(i); }}>
                    <i aria-hidden="true" /><span>{g.label}</span>
                  </button>
                ))}
              </div>
            </div>
            <div className="pp-hero-r">
              <h1 className="pp-name text-[96px] leading-[var(--tw-leading,_var(--text-8xl--line-height,_1)_)]">Stone Candle</h1>
              <p className="pp-tag">Poured by hand into stone, for the hour when the day lets go.</p>

              <div className="pp-buy">
                <p className="pp-price">{inr(PRICE)}<span> inclusive of taxes</span></p>
                <p className="pp-lbl" aria-hidden="true">Fragrance</p>
                <div className="pp-chips" role="group" aria-label="Fragrance">
                  {SCENT_IDS.map((i) => (
                    <button type="button" key={i} className="pp-chip" aria-pressed={scent === i} onClick={() => { sfx.tick(i); setScent(i); }}>
                      <span className="pp-fico"><ScentIcon id={i} /></span><span className="pp-ct"><b>{SCENTS[i].name}</b><small>{SCENTS[i].note}</small></span>{qtyOf(i) > 0 && <span className="pp-cnt" aria-label={`${qtyOf(i)} in cart`}>{qtyOf(i)} in bag</span>}
                    </button>
                  ))}
                </div>
                {here > 0 ? (
                  <div className="pp-bag" key="bag">
                    <div className="pp-qty" role="group" aria-label={`Quantity of ${SCENTS[scent].name}`}>
                      <button type="button" aria-label={here === 1 ? "Remove from cart" : "Remove one"} onClick={() => bump(-1)}>−</button>
                      <span aria-live="polite">{here}</span>
                      <button type="button" aria-label="Add one" disabled={here >= 20} onClick={() => bump(1)}>+</button>
                    </div>
                    <button type="button" className="pp-view" onClick={() => { sfx.slide(true); setCartOpen(true); }}><svg className="pp-bagico" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 8h14l-1 12H6L5 8Z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/></svg>View bag ({count})</button>
                  </div>
                ) : soldOut ? (
                  <p role="status" style={{ margin: 0, fontSize: 18 }}>Sold out. Leave your email and we will write when it is back.</p>
                ) : (
                  <button type="button" className="pp-add" key="add" onClick={add}>Add to cart</button>
                )}
                {soldOut && (
                  <form onSubmit={(e) => e.preventDefault()} style={{ display: "flex", gap: 8, margin: "12px 0 0", flexWrap: "wrap" }}>
                    <input type="email" aria-label="Email for restock notice" placeholder="Email me when it is back" defaultValue="asha@example.com" style={{ flex: "1 1 0", minWidth: 0, minHeight: 44, padding: "0 12px", font: "inherit", fontSize: 16, borderRadius: 4, border: "1px solid currentColor", background: "transparent", color: "inherit" }} />
                    <button type="submit" style={{ minHeight: 44, padding: "0 18px", font: "inherit", borderRadius: 4, border: 0, background: "currentColor", cursor: "pointer" }}><span style={{ mixBlendMode: "difference", color: "#fff" }}>Notify me</span></button>
                  </form>
                )}
                <DeliveryCheck preview="401107" />
                {!soldOut && left !== undefined && left <= 3 && <p role="status" style={{ margin: "8px 0 0", fontSize: 13, opacity: .75 }}>Only {left} left</p>}
              </div>

              <div className="pp-specs">
                <h2 className="pp-h3">Specifications</h2>
                <dl>
                <div><dt>Burn time</dt><dd>30 hours</dd></div>
                <div><dt>Weight</dt><dd>150 g</dd></div>
                <div><dt>Wax</dt><dd>Soy and beeswax</dd></div>
                <div><dt>Vessel</dt><dd>Hand-poured stone, reusable</dd></div>
                <div><dt>Fragrance</dt><dd>{SCENTS[scent].name}</dd></div>
                </dl>
              </div>

              <div className="pp-detail"><img src={clayWhite} alt="" loading="lazy" decoding="async" /></div>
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
              <div><svg className="pp-ico ico-notes" viewBox="0 0 72 72" aria-hidden="true"><defs><radialGradient id="pp-ig"><stop offset="0" stopColor="#f08a3c" stopOpacity=".5"/><stop offset=".55" stopColor="#f08a3c" stopOpacity=".14"/><stop offset="1" stopColor="#f08a3c" stopOpacity="0"/></radialGradient><linearGradient id="pp-iw" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#f08a3c" stopOpacity=".28"/><stop offset="1" stopColor="#f08a3c" stopOpacity="0"/></linearGradient></defs><path d="M30 24H42M30 24V30M42 24V30"/><path d="M33 24 24 6M36 24 35 3M39 24 48 7"/><path d="M30 30C14 36 14 50 17 58 18 62 19 63 19 64M42 30C58 36 58 50 55 58 54 62 53 63 53 64"/><path d="M16 46H56M19 58H53"/><circle className="tip ember" cx="24" cy="6" r="1.6"/><circle className="tip ember t2" cx="35" cy="3" r="1.6"/><circle className="tip ember t3" cx="48" cy="7" r="1.6"/><path className="shelf" d="M0 64H72"/></svg><dt>Notes</dt><dd>{scent === 1 ? "Damask rose, soft musk, a trace of sandalwood." : "Night jasmine, green tea leaf, warm amber."}</dd></div>
              <div><svg className="pp-ico ico-burn" viewBox="0 0 72 72" aria-hidden="true"><rect x="24" y="30" width="24" height="34" fill="url(#pp-iw)" stroke="none"/><rect x="24" y="30" width="24" height="34" rx="1"/><path d="M24 40Q30 48 34 36"/><path d="M36 30V24"/><ellipse className="glow" cx="36" cy="64" rx="24" ry="3.5" fill="url(#pp-ig)" stroke="none"/><circle className="glow" cx="36" cy="16" r="16" fill="url(#pp-ig)" stroke="none"/><path className="ember flame" d="M36 24C32 19 38 15 36 8 41 15 40 20 36 24Z"/><path className="shelf" d="M0 64H72"/></svg><dt>How to burn</dt><dd>Trim the wick to 5 mm. Let the first burn run 2 to 3 hours so the wax melts edge to edge.</dd></div>
              <div><svg className="pp-ico ico-care" viewBox="0 0 72 72" aria-hidden="true"><circle cx="36" cy="5" r="3"/><path d="M36 8V13"/><path d="M23 24 36 13 49 24Z"/><rect x="21" y="24" width="30" height="4"/><rect x="24" y="28" width="24" height="30"/><rect x="31" y="46" width="10" height="12" fill="url(#pp-iw)"/><path d="M36 46V43"/><rect x="21" y="58" width="30" height="4"/><path d="M24 62 25 64M48 62 47 64"/><circle className="glow" cx="36" cy="38" r="13" fill="url(#pp-ig)" stroke="none"/><path className="ember flame" d="M36 43C33 40 38 38 36 32 40 38 39 40 36 43Z"/><ellipse className="glow" cx="36" cy="64" rx="22" ry="3" fill="url(#pp-ig)" stroke="none"/><path className="shelf" d="M0 64H72"/></svg><dt>Care</dt><dd>Keep away from drafts and children. Never burn for more than 4 hours at a time.</dd></div>
              <div><svg className="pp-ico ico-ship" viewBox="0 0 72 72" aria-hidden="true"><rect x="14" y="32" width="44" height="32"/><rect x="11" y="24" width="50" height="8"/><path className="ember" fill="rgba(226,118,45,.2)" d="M32 24H40V64H32Z"/><path className="ember bow" d="M36 24C30 14 22 18 28 24M36 24C42 14 50 18 44 24"/><ellipse className="glow" cx="36" cy="64" rx="28" ry="3.5" fill="url(#pp-ig)" stroke="none"/><path className="shelf" d="M0 64H72"/></svg><dt>Shipping</dt><dd>Ships in 2 to 3 days. ₹49, free above ₹599.</dd></div>
            
            </dl>
          </section>

          {/* 3 · full-bleed editorial photo */}
          <figure className="pp-edit"><img src={flowers} alt="Stone Candle lit beside flowers on an altar" /></figure>

          {/* 3 · details, half width */}
          <section className="pp-more" aria-label="Product details">
            <div>
              <h2 className="pp-h3">Delivery and returns</h2>
              <dl>
                <div><dt>Shipping</dt><dd>Free above ₹599, otherwise ₹49</dd></div>
                <div><dt>Dispatch</dt><dd>Within 2 to 3 working days, tracking by email</dd></div>
                <div><dt>Damaged or wrong</dt><dd>Write to hello@22north.in within 7 days with a photo and we will replace or refund it</dd></div>
                <div><dt>Used items</dt><dd>Burnt or used items cannot be returned</dd></div>
              </dl>
            </div>
            <div>
              <h2 className="pp-h3">Burning and care</h2>
              <dl>
                <div><dt>Wick</dt><dd>Trim to 5 mm</dd></div>
                <div><dt>First burn</dt><dd>2 to 3 hours, so the wax melts edge to edge</dd></div>
                <div><dt>Each burn</dt><dd>Never more than 4 hours at a time</dd></div>
                <div><dt>Keep away from</dt><dd>Drafts and children</dd></div>
              </dl>
            </div>
          </section>

        </div>
      </div>

      {/* products from the range, on cream below the sideways story */}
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

      {footer}
    </div>
  );
}
