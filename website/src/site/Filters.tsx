"use client";
import { useEffect, useRef, useState } from "react";
import "./filters.css";
import { useShop } from "./catalog-context";
const incenseImg = "/assets/incense-lit.webp";
const dhoopImg = "/assets/terracotta.webp";
const coneImg = "/assets/cone-holder-22n.webp";
const candleImg = "/assets/candle-22n.webp";
const decorImg = "/assets/clay-white.webp";

type Props = { className?: string; style?: React.CSSProperties; defaultOpen?: boolean; defaultPicked?: string[]; picked?: string[]; onPick?: (p: string[]) => void; inline?: boolean };

// Photo for each collection tile; a collection added in the admin without its own photo uses the candle shot.
const TYPES = [
  { name: "Candles", img: candleImg },
  { name: "Incense", img: incenseImg },
  { name: "Dhoop", img: dhoopImg }, // placeholder photo until a dhoop shot exists
  { name: "Dhoop cones", img: coneImg },
  { name: "Home decor", img: decorImg },
];

// Floating white panel over the page: photo tiles for type, chips for scent and availability,
// and one Filter button at the bottom centre that opens and closes it.
// Closed, it is a single Filter button at the bottom centre.
export default function FiltersTiles({ className, style, defaultOpen = true, defaultPicked = ["Incense", "Sandalwood"], picked: pickedProp, onPick, inline }: Props) {
  const shop = useShop(), SCENTS = shop.fragrances.map((f) => f.name);
  const tiles = shop.collections.map((c) => ({ name: c.name, img: c.img ?? TYPES.find((t) => t.name === c.name)?.img ?? candleImg }));
  const [open, setOpen] = useState(defaultOpen);
  const [own, setOwn] = useState<string[]>(defaultPicked);
  const picked = pickedProp ?? own;
  const setPicked = (next: string[]) => (onPick ? onPick(next) : setOwn(next));
  const toggle = (item: string) => setPicked(picked.includes(item) ? picked.filter((x) => x !== item) : [...picked, item]);
  const root = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!inline || !open) return;
    const away = (e: MouseEvent) => { if (root.current && !root.current.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("pointerdown", away); document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("pointerdown", away); document.removeEventListener("keydown", esc); };
  }, [inline, open]);
  return (
    <section ref={root} className={`ft${inline ? " ft-inline" : ""} ${className ?? ""}`} style={style}>
      {open && (
        <div className="ft-panel" role="dialog" aria-label="Filters">
          <div className="ft-sec">
            <div className="ft-title ft-title-row">Type<button type="button" className="ft-reset" disabled={picked.length === 0} onClick={() => setPicked([])}>Reset</button></div>
            <div className="ft-grid">
              {tiles.map((t) => (
                <button type="button" key={t.name} className="ft-tile" aria-pressed={picked.includes(t.name)} onClick={() => toggle(t.name)}>
                  <img src={t.img} alt="" loading="lazy" decoding="async" />
                  <span>{t.name}</span>
                  <i className="ft-check" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg></i>
                </button>
              ))}
            </div>
          </div>
          <div className="ft-sec">
            <div className="ft-title">Fragrance</div>
            <div className="ft-chips">
              {SCENTS.map((s) => (
                <button type="button" key={s} className="ft-chip" aria-pressed={picked.includes(s)} onClick={() => toggle(s)}>
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>{s}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
      <div className="ft-dock">
        <div className="ft-bar">
          <button type="button" className="ft-icon" aria-label="Filters" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6h18M3 12h18M3 18h18" /><circle cx="9" cy="6" r="2" /><circle cx="15" cy="12" r="2" /><circle cx="8" cy="18" r="2" /></svg>
          </button>
          <button type="button" className="ft-label-btn" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
            Filter{picked.length > 0 ? ` (${picked.length})` : ""}
          </button>
        </div>
      </div>
    </section>
  );
}
