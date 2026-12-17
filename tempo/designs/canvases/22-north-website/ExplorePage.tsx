import { useEffect, useRef, useState } from "react";
import "./explore.css";
import candlePhoto from "./assets/candle-22n.webp";
import conePhoto from "./assets/cone-holder-22n.webp";
import boxPhoto from "./assets/white-hour-box.png";
import Art, { GlazeDefs, type Shape, type Tone } from "./ExploreArt";

type Kind = "candles" | "incense" | "dhoop" | "cones" | "decor";
// cx, cy: centre of the product on the 2500 x 960 field (same rhythm as the reference). s: size in px.
type Item = { cx: number; cy: number; s: number; kind: Kind; shape: Shape; name: string; tone: Tone; photo?: string; pw?: number; pb?: number };

// Placeholder products drawn top-down. Replace with cut-out photographs (keep cx, cy, s).
const items: Item[] = [
  { cx: 855, cy: 238, s: 338, kind: "candles", shape: "jar", name: "Stone candle", tone: "bone", photo: candlePhoto, pw: 76, pb: 6 },
  { cx: 1235, cy: 256, s: 364, kind: "candles", shape: "pillar", name: "Pillar candle", tone: "clay" },
  { cx: 1700, cy: 301, s: 338, kind: "incense", shape: "holder", name: "Incense stand", tone: "stone" },
  { cx: 2170, cy: 255, s: 325, kind: "cones", shape: "cones", name: "Cone holder", tone: "sage", photo: conePhoto, pw: 40, pb: 14 },
  { cx: 2620, cy: 293, s: 338, kind: "decor", shape: "vase", name: "Ceramic vase", tone: "char" },
  { cx: 850, cy: 653, s: 364, kind: "candles", shape: "taper", name: "Taper pair", tone: "stone" },
  { cx: 1230, cy: 667, s: 325, kind: "dhoop", shape: "dhoop", name: "Dhoop cups", tone: "ink" },
  { cx: 1695, cy: 625, s: 338, kind: "incense", shape: "giftbox", name: "The White Hour", tone: "bone", photo: boxPhoto, pw: 88, pb: 4 },
  { cx: 2170, cy: 654, s: 351, kind: "decor", shape: "bowl", name: "Stone bowl", tone: "sage" },
  { cx: 2630, cy: 657, s: 325, kind: "candles", shape: "jar", name: "Charcoal candle", tone: "char" },
];

const KIND: Record<Kind, string> = { candles: "Candles", incense: "Incense sticks", dhoop: "Dhoop", cones: "Cones", decor: "Home decor" };
const TONE: Record<Tone, string> = { bone: "Bone", stone: "Stone", char: "Charcoal", clay: "Clay", ink: "Ink", sage: "Sage" };
const links = ["collections", "about", "gifting", "contact"];

const GIFT = new Set<Shape>(["jar", "pillar", "taper", "box", "giftbox", "bowl"]);
const PX = 2500, PY = 960; // size of one repeat of the field
const START = { x: -530, y: -49 };
const mod = (n: number, m: number) => ((n % m) + m) % m;
const ease = (t: number) => 1 - Math.pow(1 - t, 4);

function Roll({ text }: { text: string }) {
  const ch = [...text];
  return (
    <span className="roll" aria-hidden="true">
      <span className="r1">{ch.map((c, i) => <span key={i} style={{ transitionDelay: `${i * 18}ms` }}>{c}</span>)}</span>
      <span className="r2">{ch.map((c, i) => <span key={i} style={{ transitionDelay: `${i * 18}ms` }}>{c}</span>)}</span>
    </span>
  );
}

function Card({ kind, list, shown }: { kind: Kind; list: Item[]; shown: Item[] }) {
  const box = useRef<HTMLDivElement>(null);
  const [x, setX] = useState(0);
  const [drag, setDrag] = useState(false);
  const st = useRef<null | { px: number; ox: number; moved: boolean }>(null);
  const slides = shown.length ? shown : list;
  const lim = () => { const w = box.current?.clientWidth ?? 462; return Math.min(0, w - slides.length * w * 0.8); };
  const clamp = (v: number) => Math.max(lim(), Math.min(0, v));
  return (
    <a href="#" className={`card ${shown.length ? "" : "gone"}`} draggable={false} onClick={(e) => { e.preventDefault(); }}>
      <div
        ref={box}
        className={`box ${drag ? "grabbing" : ""}`}
        onPointerDown={(e) => { st.current = { px: e.clientX, ox: x, moved: false }; setDrag(true); (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); }}
        onPointerMove={(e) => { const d = st.current; if (!d) return; setX(clamp(d.ox + e.clientX - d.px)); }}
        onPointerUp={() => {
          st.current = null; setDrag(false);
          const sw = (box.current?.clientWidth ?? 462) * 0.8;
          setX(clamp(-Math.round(-x / sw) * sw));
        }}
        onPointerCancel={() => { st.current = null; setDrag(false); }}
      >
        <div className="track" style={{ transform: `translateX(${x}px)`, transition: drag ? "none" : "transform .7s cubic-bezier(.22,1,.36,1)" }}>
          {slides.map((it, i) => (
            <div className="slide" key={i}><div className="art">{it.photo ? <img className="photo" src={it.photo} alt="" draggable={false} style={{ width: `${it.pw}%` }} /> : <Art shape={it.shape} tone={it.tone} id={`c${kind}${i}`} />}</div></div>
          ))}
        </div>
      </div>
      <div className="meta"><span className="nm">{KIND[kind]}</span><span>{shown.length} {shown.length === 1 ? "Product" : "Products"}</span></div>
    </a>
  );
}

export function ExploreMobile() { return <ExplorePage mobile />; }

export default function ExplorePage({ mobile = false }: { mobile?: boolean }) {
  const [pos, setPos] = useState(START);
  const [zoom, setZoom] = useState(1);
  const [view, setView] = useState<"free" | "grid">(mobile ? "grid" : "free");
  const [gift, setGift] = useState(false);
  const [types, setTypes] = useState<Kind[]>([]);
  const [tones, setTones] = useState<Tone[]>([]);
  const [panel, setPanel] = useState<null | "menu" | "filter">(null);
  const [dragging, setDragging] = useState(false);
  const drag = useRef<null | { px: number; py: number; ox: number; oy: number; lx: number; ly: number; vx: number; vy: number }>(null);
  const raf = useRef(0);
  const posRef = useRef(START);
  posRef.current = pos;

  useEffect(() => () => cancelAnimationFrame(raf.current), []);

  const tween = (to: { x: number; y: number }, ms = 900) => {
    cancelAnimationFrame(raf.current);
    const from = { x: posRef.current.x, y: posRef.current.y };
    const t0 = performance.now();
    const tick = (now: number) => {
      const k = ease(Math.min(1, (now - t0) / ms));
      setPos({ x: from.x + (to.x - from.x) * k, y: from.y + (to.y - from.y) * k });
      if (k < 1) raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
  };

  const down = (e: React.PointerEvent) => {
    if (view === "grid") return;
    cancelAnimationFrame(raf.current);
    drag.current = { px: e.clientX, py: e.clientY, ox: pos.x, oy: pos.y, lx: e.clientX, ly: e.clientY, vx: 0, vy: 0 };
    setDragging(true);
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };
  const move = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    d.vx = e.clientX - d.lx; d.vy = e.clientY - d.ly; d.lx = e.clientX; d.ly = e.clientY;
    setPos({ x: d.ox + (e.clientX - d.px) / zoom, y: d.oy + (e.clientY - d.py) / zoom });
  };
  const up = () => {
    const d = drag.current;
    drag.current = null;
    setDragging(false);
    if (!d) return;
    let vx = d.vx / zoom, vy = d.vy / zoom;
    const tick = () => {
      vx *= 0.94; vy *= 0.94;
      if (Math.abs(vx) < 0.05 && Math.abs(vy) < 0.05) return;
      setPos({ x: posRef.current.x + vx, y: posRef.current.y + vy });
      raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
  };

  const step = (v: number) => setZoom((z) => Math.min(1.4, Math.max(0.5, +(z + v).toFixed(2))));
  const moved = view === "free" && (Math.abs(pos.x - START.x) > 2 || Math.abs(pos.y - START.y) > 2 || zoom !== 1);
  const reset = () => { setZoom(1); tween({ x: START.x, y: START.y }); };
  const toggleView = () => { setPanel(null); setView(view === "free" ? "grid" : "free"); };

  const flip = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);
  const match = (it: Item) => (!types.length || types.includes(it.kind)) && (!tones.length || tones.includes(it.tone)) && (!gift || GIFT.has(it.shape));
  const count = items.filter(match).length;
  const anyFilter = types.length > 0 || tones.length > 0 || gift;
  const resetFilters = () => { setTypes([]); setTones([]); setGift(false); };


  const tiles: React.ReactNode[] = [];
  items.forEach((it, i) => {
    const on = match(it);
    const bx = mod(it.cx + pos.x + 500, PX) - 500; // pre-zoom screen centre x
    for (let kx = 0; kx < 2; kx++) {
      const fx = bx - kx * PX;
      for (let ky = 0; ky < 3; ky++) {
        const fy = mod(it.cy + pos.y + 400, PY) - 400 + ky * PY;
        const sx = (fx - 720) * zoom + 720, sy = (fy - 431) * zoom + 431;
        if (sx < -300 || sx > 1740 || sy < -300 || sy > 1200) continue;
        const x = fx, y = fy, s = it.s;
        tiles.push(
          <a
            key={`${i}-${kx}-${ky}`}
            href="#"
            draggable={false}
            className={`tile ${on ? "" : "gone"}`}
            style={{ width: s, height: s, transform: `translate3d(${x - s / 2}px, ${y - s / 2}px, 0)` }}
            onClick={(e) => e.preventDefault()}
          >
            <div className="pop" style={{ animationDelay: `${300 + i * 65}ms` }}>
              <div className="lift">
                {it.photo ? <img className="photo" src={it.photo} alt="" draggable={false} style={{ width: `${it.pw}%`, left: `${(100 - (it.pw ?? 60)) / 2}%`, bottom: `${it.pb}%` }} /> : <Art shape={it.shape} tone={it.tone} id={`i${i}k${kx}${ky}`} />}
              </div>
            </div>
            <span className="cap">{it.name} <span className="mut">/ {KIND[it.kind]}</span></span>
          </a>,
        );
      }
    }
  });

  return (
    <div className={`ex ${mobile ? "m" : ""}`}>
      <GlazeDefs />
      <div className={`ex-field ${dragging ? "grabbing" : ""} ${view === "grid" ? "off" : ""}`} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
        {tiles}
      </div>

      <div className={`ex-grid ${view === "grid" ? "on" : ""}`} aria-hidden={view !== "grid"}>
        <h1>Explore 22° North<br />collections</h1>
        <p>Incense sticks, dhoop, cones, candles and home decor, made slowly in small batches and finished by hand. Choose a collection to begin.</p>
        <div className="cards">
          {(Object.keys(KIND) as Kind[]).map((k) => {
            const list = items.filter((it) => it.kind === k);
            const shown = list.filter(match);
            return (
              <Card key={k + shown.length} kind={k} list={list} shown={shown} />
            );
          })}
        </div>
        <footer>
          <div><h3>Studio</h3><p>Every piece is poured, rolled or fired by hand in Ahmedabad, in batches small enough to check one by one.</p></div>
          <div><h3>Materials</h3><p>Plant resins, cold-pressed waxes and natural clays. Nothing synthetic, nothing hurried.</p></div>
        </footer>
      </div>

      {count === 0 && (
        <div className="empty" role="status">
          <p>No pieces match these filters.</p>
          <button type="button" onClick={resetFilters}>Reset filters</button>
        </div>
      )}

      <a className="ex-logo" href="#" aria-label="22 degrees North, home">22° North</a>

      <div className="ex-ui ex-view">
        <button type="button" className="pill" aria-label={view === "free" ? "experience view" : "grid view"} onClick={toggleView}>
          <span className="sq" data-rest={view === "grid" ? "grid" : undefined}>
            <span className="vdots"><i /><i /><i /><i /><i /><i /><i /><i /><i /></span>
          </span>
          <span className="bx"><Roll key={view} text={view === "free" ? "experience view" : "grid view"} /></span>
        </button>
      </div>

      <div className="ex-ui ex-menu">
        <nav aria-label="Primary" className={panel === "menu" ? "open" : ""}>
          <button type="button" className="mb" aria-label={panel === "menu" ? "Close menu" : "Open menu"} aria-expanded={panel === "menu"} onClick={() => setPanel(panel === "menu" ? null : "menu")}>
            <svg className="burger" width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.4"><path d="M3 5h12M3 9h12M3 13h12" /></svg>
            <svg className="cross" width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.3"><path d="m3 3 10 10M13 3 3 13" /></svg>
          </button>
          <ul>
            {links.map((l, n) => (
              <li key={l} style={{ animationDelay: `${n * 55 + 110 - n * 0}ms`, ["--o" as string]: `${(links.length - 1 - n) * 40}ms` }}>
                <a href="#" onClick={(e) => e.preventDefault()}><i className={n === 0 ? "cur" : ""} />{l}</a>
              </li>
            ))}
          </ul>
        </nav>
      </div>

      <div className="ex-ui ex-filter" aria-live="polite">
        <button type="button" className={`pill ${panel === "filter" ? "open" : ""}`} aria-label={`filter (${count})`} aria-expanded={panel === "filter"} onClick={() => setPanel(panel === "filter" ? null : "filter")}>
          <span className="sq"><span className="fslider"><i /><i /><i /></span></span>
          <span className="bx"><Roll text={`filter (${count})`} /></span>
        </button>
        {moved && <button type="button" className="reset" onClick={reset}>reset</button>}
      </div>

      <div className="glass" data-open={panel === "filter"}>
        <div className="grow"><span className="lab">(Type)</span>{(Object.keys(KIND) as Kind[]).map((k) => (
          <button key={k} type="button" aria-pressed={types.includes(k)} onClick={() => setTypes(flip(types, k))}>{KIND[k]}</button>
        ))}</div>
        <div className="grow"><span className="lab">(Colour)</span>{(Object.keys(TONE) as Tone[]).map((k) => (
          <button key={k} type="button" aria-pressed={tones.includes(k)} onClick={() => setTones(flip(tones, k))}>{TONE[k]}</button>
        ))}</div>
        <div className="grow"><button type="button" aria-pressed={gift} onClick={() => setGift(!gift)}>Gift-ready only</button></div>
        <div className="gfoot"><span className="mut">{count} of {items.length} pieces</span><button type="button" className="clear" disabled={!anyFilter} onClick={resetFilters}>Reset</button></div>
      </div>

      <div className={`ex-ui ex-zoom ${view === "grid" ? "hide" : ""}`}>
        <span className="hint">
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.2"><path d="M8 1v14M1 8h14M8 1 6 3M8 1l2 2M8 15l-2-2M8 15l2-2M1 8l2-2M1 8l2 2M15 8l-2-2M15 8l-2 2" /></svg>
          Drag to explore
        </span>
        <button type="button" aria-label="Zoom out" disabled={zoom <= 0.5} onClick={() => step(-0.2)}>
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round"><path d="M3 8h10" /></svg>
        </button>
        <button type="button" aria-label="Zoom in" disabled={zoom >= 1.4} onClick={() => step(0.2)}>
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round"><path d="M3 8h10M8 3v10" /></svg>
        </button>
      </div>
    </div>
  );
}
