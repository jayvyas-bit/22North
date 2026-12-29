"use client";
import { useEffect, useRef, useState } from "react";
import Link from "../Link";
import { useCatalog } from "../catalog-context";
import { useLights } from "../lights";
import { useNav } from "../navctx";
import { sfx } from "../sound";
import ShelfCanvas from "./ShelfCanvas";
import { SHELVES, LEDGE_TOP, toFrame } from "./shelf-geometry";
import "./ShelfHero.css";

// Home hero: headline and collection list on the left, the oak shelf (3D, from the GLB) on the right.
// Products are placeholder shapes for now, placed on the ledges; real renders replace them without changing the interaction.
const GROUPS = [
  { key: "candles", label: "Candles", type: "Candles" },
  { key: "incense", label: "Incense", type: "Incense" },
  { key: "cones", label: "Cones", type: "Dhoop cones" },
  { key: "decor", label: "Decor", type: "Home decor" },
] as const;
type Key = (typeof GROUPS)[number]["key"];
const href = (type: string) => `/collections?type=${encodeURIComponent(type)}`;

// shelf index, x centre (metres), group, css class, shape
type Slot = { s: 0 | 1 | 2; x: number; k: Key; cls: string; first?: boolean; body: React.ReactNode };
const tin = <><i className="sh-lid" /><i className="sh-body"><u>22° NORTH</u></i></>;
const SLOTS: Slot[] = [
  { s: 0, x: -0.12, k: "candles", cls: "sh-tin", first: true, body: tin },
  { s: 1, x: -0.27, k: "incense", cls: "sh-box", first: true, body: <u>INCENSE</u> },
  { s: 1, x: -0.17, k: "incense", cls: "sh-box sh-box-b", body: <u>INCENSE</u> },
  { s: 1, x: -0.05, k: "incense", cls: "sh-bundle", body: <>{Array.from({ length: 9 }, (_, i) => <i key={i} style={{ "--n": i } as React.CSSProperties} />)}</> },
  { s: 1, x: 0.1, k: "cones", cls: "sh-cone", first: true, body: <><i className="sh-clid" /><u>CONES</u></> },
  { s: 1, x: 0.23, k: "cones", cls: "sh-cone sh-cone-b", body: <><i className="sh-clid" /><u>CONES</u></> },
  { s: 2, x: -0.2, k: "decor", cls: "sh-tray", first: true, body: <i /> },
  { s: 2, x: 0.02, k: "decor", cls: "sh-cup", body: <i /> },
];

export default function ShelfHero({ line1 = "We make your home", line2 = "smell good" }: { line1?: string; line2?: string }) {
  const catalog = useCatalog();
  const [lights] = useLights();
  const [act, setAct] = useState<Key | null>(null);
  const [gl, setGl] = useState(false);
  const nav = useNav();
  // the candle tin's lid opens while "candles" is active, so the lid sound follows it (silent unless the visitor turned sound on)
  const was = useRef<Key | null>(null);
  useEffect(() => { if (act === "candles") sfx.lid(true); else if (was.current === "candles") sfx.lid(false); was.current = act; }, [act]);
  const names = Object.fromEntries(catalog.map((d) => [d.slug, d.name])) as Record<string, string>;
  // a click on a product opens its page; if the admin has removed it, fall back to its collection
  const go = (k: Key, slug?: string) => { sfx.wood(); const g = GROUPS.find((x) => x.key === k)!, to = slug && names[slug] ? `/products/${slug}` : href(g.type); if (nav) nav.go(g.label, to); else window.location.href = to; };
  const labels = Object.fromEntries(GROUPS.map((g) => [g.key, g.label])) as Record<Key, string>;
  const count = (type: string) => catalog.filter((p) => p.type === type).length;
  const on = (k: Key) => ({ onMouseOver: () => setAct(k), onMouseOut: () => setAct(null), onFocus: () => setAct(k), onBlur: () => setAct(null) });
  return (
    <section className={"sh" + (act ? " sh-has-on" : "") + (gl ? " sh-3d" : "")} aria-label="22° North">
      <div className="sh-left">
        <h1><span><i>{line1}</i></span><span><i className="sh-mute">{line2}</i></span></h1>
        <p className="sh-sub">Candles, incense, cones and home decor, made by hand.</p>
        <div className="sh-foot"><Link to="/collections" label="Collections">Shop all <b>→</b></Link></div>
        <ul className="sh-list">
          {GROUPS.map((g) => (
            <li key={g.key} className={act === g.key ? "is-on" : ""} {...on(g.key)}>
              <Link to={href(g.type)} label={g.label}><span>{g.label}</span><em>{count(g.type)}</em></Link>
            </li>
          ))}
        </ul>
      </div>
      <div className="sh-stage">
        <div className="sh-shelf">
          <ShelfCanvas night={!lights} act={act} onAct={setAct} onGo={go} labels={labels} names={names} onReady={() => setGl(true)} />
          {SHELVES.map((sh, i) => {
            const a = toFrame(sh.x0, sh.y + LEDGE_TOP, 0.1), b = toFrame(sh.x0 + sh.w, sh.y + LEDGE_TOP, 0.1);
            return <i key={i} className="sh-plank" style={{ left: a.left + "%", top: a.top + "%", width: b.left - a.left + "%" }} />;
          })}
          {SLOTS.map((o, i) => {
            const g = GROUPS.find((x) => x.key === o.k)!, p = toFrame(o.x, SHELVES[o.s].y + LEDGE_TOP);
            return (
              <span key={i} className="sh-slot" style={{ left: p.left + "%", top: p.top + "%" }} {...on(o.k)}>
                <Link to={href(g.type)} label={g.label} className={"sh-item " + o.cls + (o.first ? " sh-first" : "") + (act === o.k ? " is-on" : "")}>
                  {o.body}
                  <span className="sh-tag" aria-hidden="true">{g.label} <b>→</b></span>
                  <span className="sh-sr">{g.label}</span>
                </Link>
              </span>
            );
          })}
        </div>
      </div>
    </section>
  );
}
