"use client";
import DeliveryCheck from "./DeliveryCheck";
import Reviews, { RatingLink, useReviews } from "./Reviews";
import { inr } from "../lib/money";
import { useLights, NIGHT_PAGE } from "./lights";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import "./product-page.css";
import Navbar from "./Navbar";
import CartDrawer, { AddedToast, type AddedNote, type CartLine } from "./CartDrawer";
import { Button } from "../ui";
import { sfx } from "./sound";
import { usePersistedLines } from "./cart";
import { useAuth, openAuth } from "./auth";
import ShotVideo from "./ShotVideo";
import WishHeart from "./WishHeart";
import { flyToCart } from "./fly";
import { noteFor, priceFor } from "./product-data";
import { useCatalog, useDetail, useShop } from "./catalog-context";
const candle = "/assets/candle-22n.webp";
const cone = "/assets/cone-holder-22n.webp";
const incenseLit = "/assets/incense-lit.webp";
const terracotta = "/assets/terracotta.webp";
const potter = "/assets/potter.webp";
const shelves = "/assets/clay-shelves.webp";
const flowers = "/assets/flowers-ritual.webp";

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

type Props = { style?: React.CSSProperties; width?: number; footer?: ReactNode; defaultAdded?: number; persist?: boolean; onHome?: () => void; onCheckout?: (to?: "bag" | "pay") => void; slug?: string; onOpenProduct?: (slug: string) => void; stockLeft?: number };

// The page takes its colour from the chosen scent: a deep panel and a soft glow behind the candle.
const TONES: Record<number, { panel: string; glow: [string, string, string] }> = {
  0: { panel: "#5E4328", glow: ["#F6DDB8", "#DDB27A", "#B98B5A"] },
  1: { panel: "#283268", glow: ["#E4E8F6", "#AEB8DE", "#7B88BF"] },
  2: { panel: "#3B2A20", glow: ["#D9C2A3", "#9A7A58", "#5A4636"] },
  3: { panel: "#5B2F26", glow: ["#F6E4C9", "#E8935A", "#B9552F"] },
  4: { panel: "#3F4A38", glow: ["#DCE2CB", "#AAB58F", "#7C8466"] },
};


// Product details, after Palmer: one pinned-height horizontal track (hero split, editorial photo, product grid).
function NotifyMe({ lineKey }: { lineKey: string }) {
  const [email, setEmail] = useState(""), [state, setState] = useState<"idle" | "busy" | "done" | "bad">("idle");
  async function submit(e: React.FormEvent) {
    e.preventDefault(); setState("busy");
    try { const r = await fetch("/api/notify", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ lineKey, email }) }); setState(r.ok ? "done" : "bad"); } catch { setState("bad"); }
  }
  if (state === "done") return <p role="status" className="pp-note">Noted. We will write when it is back.</p>;
  return (
    <form onSubmit={submit} className="pp-notify">
      <input type="email" required aria-label="Email for restock notice" placeholder="Email me when it is back" value={email} onChange={(e) => setEmail(e.target.value)} />
      <Button type="submit" disabled={state === "busy"}>Notify me</Button>
      {state === "bad" && <p role="alert" className="pp-note">That did not work. Please check the email and try again.</p>}
    </form>
  );
}

export default function ProductPage({ style, width = 1440, footer, defaultAdded = 0, persist = false, onHome, onCheckout, slug = "stone-candle", onOpenProduct, stockLeft }: Props) {
  const DETAILS = useCatalog();
  const shop = useShop();
  const SCENTS = shop.fragrances;
  const P = useDetail(slug);
  const auth = useAuth();
  const rev = useReviews(slug);
  const SCENT_IDS = P.scents.length ? P.scents : [0];
  const GALLERY = P.gallery;
  const opt = (i: number) => P.scents.length ? `${SCENTS[i].name}, ${P.size}` : P.size;
  const [lights] = useLights();
  const [lines, setLines] = usePersistedLines(persist, defaultAdded > 0 ? [{ key: "demo", name: P.name, type: P.type, option: opt(SCENT_IDS[0]), price: priceFor(P, SCENT_IDS[0]), qty: defaultAdded, img: P.cartImg, contain: P.cartContain }] : []);
  const [cartOpen, setCartOpen] = useState(false);
  const [note, setNote] = useState<AddedNote>(null);
  const [scent, setScent] = useState(SCENT_IDS[0]);
  const PRICE = priceFor(P, scent); // each fragrance can have its own price
  const [shot, setShot] = useState(0);
  const [stock, setStock] = useState<Record<string, number>>({});
  useEffect(() => { fetch("/api/stock").then((r) => r.ok ? r.json() : {}).then(setStock).catch(() => {}); }, []);
  const left = stockLeft ?? stock[`${P.id}-${scent}-0`]; // undefined = not tracked (made to order)
  const soldOut = left === 0;
  const cap = left !== undefined && left < 10 ? left : 20; // the shop API reports at most 10, so 10 means "plenty"
  const [buyOut, setBuyOut] = useState(false); // the main buy button has scrolled out of view
  const buyRef = useRef<HTMLDivElement>(null);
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
  // Editorial photo: pinned full width, the info panel slides over half of it; --ep 0 = entering, 1 = settled.
  useEffect(() => {
    const el = track.current;
    const fig = el?.querySelector<HTMLElement>(".pp-edit");
    if (!el || !fig) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let raf = 0;
    const update = () => {
      raf = 0;
      if (reduce) { fig.style.setProperty("--ep", "1"); return; }
      // 0 = the photo panel starts to enter, 0.67 = it fills the screen, 1 = the info panel has slid over half of it
      const tr = el.getBoundingClientRect(), pr = fig.parentElement!.getBoundingClientRect();
      const p = (tr.right - pr.left) / pr.width;
      fig.style.setProperty("--ep", String(Math.max(0, Math.min(1, p))));
    };
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(update); };
    update();
    el.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => { el.removeEventListener("scroll", onScroll); window.removeEventListener("resize", onScroll); if (raf) cancelAnimationFrame(raf); };
  }, []);
  useEffect(() => {
    const el = buyRef.current;
    if (!el || !("IntersectionObserver" in window)) return;
    const io = new IntersectionObserver(([e]) => setBuyOut(!e.isIntersecting && e.boundingClientRect.top < 0), { threshold: 0 });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  const count = lines.reduce((n, l) => n + l.qty, 0);
  // The bag plus this item, so the delivery price shown here is the one checkout will charge.
  const thisKey = `${P.id}-${scent}-0`;
  const shipItems = (lines.some((l) => l.key === thisKey) ? lines : [...lines, { key: thisKey, qty: 1 }]).map((l) => `${l.key}:${l.qty}`).join(",");

  const add = () => {
    sfx.tap();
    const key = `${P.id}-${scent}-0`;
    setLines((ls) => ls.some((x) => x.key === key) ? ls.map((x) => x.key === key ? { ...x, qty: Math.min(x.qty + 1, cap) } : x) : [...ls, { key, name: P.name, type: P.type, option: opt(scent), price: PRICE, qty: 1, img: P.cartImg, contain: P.cartContain }]);
    const from = heroL.current?.querySelector(".pp-shot.on, .pp-shot")?.getBoundingClientRect() ?? heroL.current?.getBoundingClientRect();
    flyToCart(page.current, from ?? new DOMRect(300, 300, 200, 200), P.cartImg, true, () => setNote({ id: Date.now(), text: `Added: ${P.name}${P.scents.length ? ", " + SCENTS[scent].name : ""}` }), persist);
  };
  const qtyOf = (id: number) => lines.find((x) => x.key === `${P.id}-${id}-0`)?.qty ?? 0;
  const here = qtyOf(scent);
  const bump = (d: number) => { sfx.tap(); const key = `${P.id}-${scent}-0`; setLines((ls) => ls.flatMap((x) => x.key !== key ? [x] : x.qty + d <= 0 ? [] : [{ ...x, qty: Math.min(x.qty + d, cap) }])); };
  const heroL = useRef<HTMLDivElement>(null);
  const curSide = useRef(1);
  // Pointer over the photo: a small hairline label follows it ("Prev" on the left half, "Next" on the right); click turns the photo.
  const moveCur = (e: React.MouseEvent<HTMLDivElement>) => {
    const el = heroL.current; if (!el) return;
    const r = el.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
    const side = x > r.width / 2 ? 1 : -1;
    const over = (e.target as HTMLElement).closest(".pp-gal, .wh");
    if (curSide.current !== side) { curSide.current = side; el.querySelector(".pp-cur")!.textContent = side > 0 ? "Next" : "Prev"; }
    el.style.setProperty("--cx", x + "px"); el.style.setProperty("--cy", y + "px");
    if (over) el.removeAttribute("data-cur"); else el.setAttribute("data-cur", "1");
  };
  const step = (d: number) => { sfx.tick(d > 0 ? 2 : 1); setShot((i) => (i + d + GALLERY.length) % GALLERY.length); };

  return (
    <div className={lights ? "pp" : "pp pp-night"} ref={page} style={{ ...style, ...(lights ? {} : NIGHT_PAGE), width }}>
      <div className="pp-navwrap">
        <Navbar style={{ ...style, width }} onHome={onHome} cartCount={count} onCart={() => { sfx.slide(!cartOpen); setCartOpen((o) => !o); }} />
        <AddedToast note={note} onDone={() => setNote(null)} onView={() => { setNote(null); sfx.slide(true); setCartOpen(true); }} />
        <CartDrawer onCheckout={onCheckout} open={cartOpen} lines={lines} onClose={() => { sfx.slide(false); setCartOpen(false); }} onQty={(k, q) => setLines((ls) => q < 1 ? ls.filter((x) => x.key !== k) : ls.map((x) => x.key === k ? { ...x, qty: Math.min(q, k === `${P.id}-${scent}-0` ? cap : 20) } : x))} onRemove={(k) => setLines((ls) => ls.filter((x) => x.key !== k))} onRestore={(l, i) => setLines((ls) => ls.some((x) => x.key === l.key) ? ls : [...ls.slice(0, Math.max(0, i)), l, ...ls.slice(Math.max(0, i))])} />
      </div>

      <div className="pp-zone" style={{ "--sc": TONES[scent].panel, "--g1": TONES[scent].glow[0], "--g2": TONES[scent].glow[1], "--g3": TONES[scent].glow[2] } as React.CSSProperties}>
        <div className="pp-track" ref={track} tabIndex={0} role="region" aria-label={`${P.name}. Scroll sideways for more`}>
          {/* 1 · hero split */}
          <section className="pp-hero" aria-label={P.name}>
            <div className="pp-hero-l" ref={heroL} onMouseMove={moveCur} onMouseLeave={() => heroL.current?.removeAttribute("data-cur")} onClick={(e) => { if (!(e.target as HTMLElement).closest(".pp-gal, .wh")) step(curSide.current); }}>
              {GALLERY[shot].video
                ? <ShotVideo key={shot} className={`pp-shot${GALLERY[shot].contain ? " pp-contain" : ""}`} src={GALLERY[shot].video!} poster={GALLERY[shot].src} alt={GALLERY[shot].alt} />
                : <img key={shot} className={`pp-shot${GALLERY[shot].contain ? " pp-contain" : ""}`} src={GALLERY[shot].src} alt={GALLERY[shot].alt} />}
              <WishHeart slug={P.slug} name={P.name} className="wh--img" />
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
              <div className="pp-top">
                <h1 className="pp-name">{P.name}</h1>
                <RatingLink data={rev} />
                <p className="pp-tag">{P.tagline}</p>
              </div>

              <div className="pp-bottom">
              <div className="pp-buy" ref={buyRef}>
                <p className="pp-price">{inr(PRICE)}<span> inclusive of taxes</span></p>
                {P.scents.length > 0 && <p className="pp-lbl" aria-hidden="true">Fragrance</p>}
                {P.scents.length > 0 && <div className="pp-chips" role="group" aria-label="Fragrance">
                  {SCENT_IDS.map((i) => (
                    <button type="button" key={i} className="pp-chip" aria-pressed={scent === i} onClick={() => { sfx.tick(i); setScent(i); }}>
                      <span className="pp-fico"><ScentIcon id={i} /></span><span className="pp-ct"><b>{SCENTS[i].name}</b><small>{SCENTS[i].note}</small></span>
                    </button>
                  ))}
                </div>}
                {left !== undefined && left > 0 && left <= 5 && <p role="status" className="pp-note pp-low">{here >= cap ? `That is all we have of this one (${left}).` : `Only ${left} left.`}</p>}
                {here > 0 ? (
                  <div className="pp-bag" key="bag">
                    <div className="pp-qty" role="group" aria-label={`Quantity of ${P.name}`}>
                      <button type="button" aria-label={here === 1 ? "Remove from cart" : "Remove one"} onClick={() => bump(-1)}>−</button>
                      <span aria-live="polite">{here}</span>
                      <button type="button" aria-label="Add one" disabled={here >= cap} onClick={() => bump(1)}>+</button>
                    </div>
                    <Button variant="ghost" block className="pp-view" onClick={() => { sfx.slide(true); setCartOpen(true); }}><svg className="cx-btn-ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 8h14l-1 12H6L5 8Z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/></svg>View bag ({count})</Button>
                  </div>
                ) : soldOut ? (
                  <p role="status" className="pp-note pp-note--lg">Sold out. Leave your email and we will write when it is back.</p>
                ) : (
                  <Button block className="pp-add cx-btn--resp" key="add" onClick={add}>Add to cart</Button>
                )}
                {!soldOut && <DeliveryCheck items={shipItems} />}
                <p className="pp-ret">{shop.codEnabled ? "Pay online or on delivery. " : ""}Arrives damaged? We replace or refund it. <a href="/returns">Tell us within 7 days</a>. Burned or opened items cannot be returned.</p>
                {soldOut && here === 0 && <NotifyMe lineKey={`${P.id}-${scent}-0`} />}
                {soldOut && here > 0 && <p role="status" className="pp-note">This one has just sold out. Remove it from your bag to continue.</p>}
              </div>

              <ul className="pp-facts" aria-label="At a glance">
                {P.specs.slice(0, 3).map(([k, v]) => <li key={k}><b>{v}</b><span>{k}</span></li>)}
              </ul>
              </div>

            </div>
          </section>

          {/* 2 · story and details */}
          <section className="pp-story" aria-labelledby="pp-st">
            <figure className="pp-detail"><img src="/assets/clay-white.webp" alt="Hand-thrown clay vessel in white glaze" loading="lazy" decoding="async" /></figure>
            <div className="pp-story-main">
              <h2 id="pp-st" className="pp-story-h">Made slowly, in small batches.</h2>
              <p className="pp-story-p">{P.story[0]}</p>
              <p className="pp-story-p">{P.story[1]}</p>
            </div>
            <dl className="pp-story-d">
              <div><svg className="pp-ico ico-notes" viewBox="0 0 72 72" aria-hidden="true"><defs><radialGradient id="pp-ig"><stop offset="0" stopColor="#f08a3c" stopOpacity=".5"/><stop offset=".55" stopColor="#f08a3c" stopOpacity=".14"/><stop offset="1" stopColor="#f08a3c" stopOpacity="0"/></radialGradient><linearGradient id="pp-iw" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#f08a3c" stopOpacity=".28"/><stop offset="1" stopColor="#f08a3c" stopOpacity="0"/></linearGradient></defs><path d="M30 24H42M30 24V30M42 24V30"/><path d="M33 24 24 6M36 24 35 3M39 24 48 7"/><path d="M30 30C14 36 14 50 17 58 18 62 19 63 19 64M42 30C58 36 58 50 55 58 54 62 53 63 53 64"/><path d="M16 46H56M19 58H53"/><circle className="tip ember" cx="24" cy="6" r="1.6"/><circle className="tip ember t2" cx="35" cy="3" r="1.6"/><circle className="tip ember t3" cx="48" cy="7" r="1.6"/><path className="shelf" d="M0 64H72"/></svg><dt>{P.notesLabel}</dt><dd>{noteFor(P, scent)}</dd></div>
              <div className={P.type === "Candles" ? undefined : "pp-rule"}><svg className="pp-ico ico-burn" viewBox="0 0 72 72" aria-hidden="true"><rect x="24" y="30" width="24" height="34" fill="url(#pp-iw)" stroke="none"/><rect x="24" y="30" width="24" height="34" rx="1"/><path d="M24 40Q30 48 34 36"/><path d="M36 30V24"/><ellipse className="glow" cx="36" cy="64" rx="24" ry="3.5" fill="url(#pp-ig)" stroke="none"/><circle className="glow" cx="36" cy="16" r="16" fill="url(#pp-ig)" stroke="none"/><path className="ember flame" d="M36 24C32 19 38 15 36 8 41 15 40 20 36 24Z"/><path className="shelf" d="M0 64H72"/></svg><dt>{P.burn[0]}</dt><dd>{P.burn[1]}</dd></div>
              {/* candles only: the refill and reuse ritual stacks into this same panel to save a slide of scrolling */}
              {P.type === "Candles" && (
                <>
                  <div className="pp-rule"><svg className="pp-ico ico-burn" viewBox="0 0 72 72" aria-hidden="true"><path d="M20 34H52V62Q52 64 50 64H22Q20 64 20 62Z"/><path d="M20 44H52M26 54H46" opacity=".5"/><path d="M36 34V28"/><path className="ember flame" d="M36 28C32 23 38 19 36 12 41 19 40 24 36 28Z"/><path className="shelf" d="M0 64H72"/></svg><dt>Finish</dt><dd>Enjoy the candle down to the last of the wax.</dd></div>
                  <div><svg className="pp-ico ico-reuse" viewBox="0 0 72 72" aria-hidden="true"><path d="M20 34H52V62Q52 64 50 64H22Q20 64 20 62Z"/><path d="M20 44H52M26 54H46" opacity=".5"/><path d="M30 34 26 16M36 34V8M42 34 47 18"/><circle className="tip ember" cx="26" cy="15" r="2.2"/><circle className="tip ember t2" cx="36" cy="7" r="2.2"/><circle className="tip ember t3" cx="47" cy="17" r="2.2"/><path className="shelf" d="M0 64H72"/></svg><dt>Keep</dt><dd>Keep the vessel for incense, flowers and small things on a shelf.</dd></div>
                </>
              )}
            </dl>
          </section>


          {/* 6 · the end of the track: half photo, half detail */}
          <div className="pp-fin">
            <figure className="pp-edit"><img src={P.editorial} alt={P.editorialAlt} loading="lazy" decoding="async" /></figure>
            <section className="pp-ref" aria-labelledby="pp-rf">
              <h2 id="pp-rf" className="pp-story-h">In detail.</h2>
              {/* the first three specs already sit in the hero facts row, so only the rest are listed here */}
              {P.specs.length > 3 && <dl className="pp-ref-spec" aria-label="More specifications">
                  {[...P.specs.slice(3), ["Made in", "India"]].map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
                </dl>}

              <dl className="pp-story-d">
                <div><svg className="pp-ico ico-care" viewBox="0 0 72 72" aria-hidden="true"><circle cx="36" cy="5" r="3"/><path d="M36 8V13"/><path d="M23 24 36 13 49 24Z"/><rect x="21" y="24" width="30" height="4"/><rect x="24" y="28" width="24" height="30"/><rect x="31" y="46" width="10" height="12" fill="url(#pp-iw)"/><path d="M36 46V43"/><rect x="21" y="58" width="30" height="4"/><path d="M24 62 25 64M48 62 47 64"/><circle className="glow" cx="36" cy="38" r="13" fill="url(#pp-ig)" stroke="none"/><path className="ember flame" d="M36 43C33 40 38 38 36 32 40 38 39 40 36 43Z"/><ellipse className="glow" cx="36" cy="64" rx="22" ry="3" fill="url(#pp-ig)" stroke="none"/><path className="shelf" d="M0 64H72"/></svg><dt>{P.care[0]}</dt><dd>{P.care[1]}</dd></div>
              </dl>
            </section>
          </div>
        </div>
      </div>

      <Reviews data={rev} />

      {/* products from the range, on cream below the sideways story */}
      <section className="pp-prods" aria-labelledby="pp-mt">
        <h2 id="pp-mt" className="pp-h3 pp-prods-h">From the same hands</h2>
        <div className="pp-grid">
          {DETAILS.filter((m) => m.id !== P.id).map((m) => (
            <a className="pp-card" href={`/products/${m.slug}`} key={m.id} onClick={(e) => { if (onOpenProduct) { e.preventDefault(); onOpenProduct(m.slug); } }} aria-label={`${m.name}, ${inr(m.price)}`}>
              <span className="pp-box">
                <img className={m.cartContain ? "pp-contain" : ""} src={m.cartImg} alt={m.name ?? ""} loading="lazy" decoding="async" />
                <svg className="pp-open" viewBox="0 0 24 24" aria-hidden="true"><path d="M14 4h6v6M20 4l-7 7M10 20H4v-6M4 20l7-7" /></svg>
              </span>
              <span className="pp-cap"><span>{m.name}</span><span>{inr(m.price)}</span></span>
            </a>
          ))}
        </div>
      </section>

      {width <= 900 && typeof document !== "undefined" && createPortal(
        <div style={lights ? undefined : NIGHT_PAGE} className={`pp-sticky${buyOut ? " on" : ""}`} aria-hidden={!buyOut}>
          <div><b>{P.name}</b><span>{inr(PRICE)}{P.scents.length ? `, ${SCENTS[scent].name}` : ""}</span></div>
          <Button size="sm" tabIndex={buyOut ? 0 : -1} disabled={soldOut && here === 0} onClick={here > 0 ? () => { sfx.slide(true); setCartOpen(true); } : add}>{here > 0 ? <><svg className="cx-btn-ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 8h14l-1 12H6L5 8Z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/></svg>{`View bag (${count})`}</> : "Add to cart"}</Button>
        </div>, document.body)}
      {footer}
    </div>
  );
}
