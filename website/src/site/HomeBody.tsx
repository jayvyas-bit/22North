"use client";
import { useState } from "react";
import Link from "./Link";
import "./home.css";

export type HomeImg = { hero: string; candle: string; incense: string; dhoop: string; potter: string; flowers: string; shelves: string };

const CATS: [string, string][] = [
  ["Incense", "Rolled by hand on bamboo"],
  ["Dhoop", "Dense, resinous, slow"],
  ["Cones", "Twenty-five minutes each"],
  ["Candles", "Poured into stone"],
  ["Decor", "Thrown in clay"],
];
const PIC: Record<string, keyof HomeImg> = { Incense: "incense", Dhoop: "dhoop", Cones: "dhoop", Candles: "candle", Decor: "shelves" };
const TYPE_OF: Record<string, string> = { Cones: "Dhoop cones", Decor: "Home decor" };
const HOURS: { name: string; when: string; line: string; pick: string; price: string; slug: string; img: keyof HomeImg }[] = [
  { name: "Morning", when: "Before the day starts", line: "Sandal and light woods, burned while the house is still asleep.", pick: "Morning Sandal", price: "₹450", slug: "morning-sandal", img: "flowers" },
  { name: "Evening", when: "When the house slows down", line: "Dense resins and warm smoke, for the hour you finally sit down.", pick: "Temple Dhoop", price: "₹540", slug: "temple-dhoop", img: "dhoop" },
  { name: "Night", when: "The last light", line: "A candle poured into stone, left to burn down while you read.", pick: "Stone Candle", price: "₹950", slug: "stone-candle", img: "candle" },
];

export type HomeCopy = { headline: string; subline: string }; // editable in Admin > Site content

// The home page. Shared by the live site and the canvas.
export default function HomeBody({ img, copy }: { img: HomeImg; copy?: HomeCopy }) {
  const [h, setH] = useState(0);
  const hr = HOURS[h];
  return (
    <>
      <section className="hm-hero">
        <div className="hm-hero-text">
          <h1>{(copy?.headline ?? "Light something\nslowly.").split("\n").map((l, i) => i ? <span key={i}><br />{l}</span> : l)}</h1>
          <p className="cx-lede">{copy?.subline ?? "Incense, dhoop, candles and home decor, made by hand in small batches in India."}</p>
          <div className="hm-cta">
            <Link to="/collections" label="Collections" className="cx-btn">Shop the collection</Link>
          </div>
        </div>
        <div className="hm-niches">
          <figure className="hm-niche a"><img src={img.hero} alt="Incense burning on a clay holder" fetchPriority="high" decoding="async" /></figure>
          <figure className="hm-niche b"><img src={img.candle} alt="A hand-poured stone candle" /></figure>
        </div>
      </section>

      <section className="hm-hours" aria-label="Light for every hour">
        <div className="hm-hours-l">
          <h2>Light for<br />every hour.</h2>
          <ul role="tablist" aria-label="Time of day">
            {HOURS.map((x, i) => (
              <li key={x.name} role="presentation">
                <button type="button" role="tab" aria-selected={i === h} data-on={i === h} onClick={() => setH(i)}>
                  <span className="hm-dot" aria-hidden="true" />
                  <span className="hm-hn">{x.name}</span>
                  <span className="hm-hw">{x.when}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
        <div className="hm-hours-r" key={hr.name} role="tabpanel">
          <div className="hm-hours-img"><img src={img[hr.img]} alt="" loading="lazy" decoding="async" /></div>
          <p className="hm-hours-line">{hr.line}</p>
          <Link to={`/products/${hr.slug}`} label={hr.pick} className="hm-hours-pick"><span>{hr.pick}</span><span>{hr.price}</span></Link>
        </div>
      </section>

      <section className="hm-index" aria-label="Everything we make">
        <h2>Everything<br />we make.</h2>
        <ul>
          {CATS.map(([n, d]) => (
            <li key={n}><Link to={`/collections?type=${encodeURIComponent(TYPE_OF[n] ?? n)}`} label={n} className="hm-row"><span className="hm-row-n">{n}</span><span className="hm-row-d">{d}</span><img className="hm-row-img" src={img[PIC[n]]} alt="" loading="lazy" decoding="async" /></Link></li>
          ))}
        </ul>
      </section>

      <section className="hm-craft">
        <div className="hm-craft-l"><h2>Made slowly, by people.</h2></div>
        <div className="hm-craft-r">
          <p className="hm-quote">Every stick is rolled, every candle poured and every vessel thrown by hand. Small batches, ingredients we can name.</p>
          <div className="hm-arches">
            <figure className="hm-arch"><img src={img.potter} alt="A potter inspecting her work" loading="lazy" decoding="async" /></figure>
            <figure className="hm-arch low"><img src={img.shelves} alt="Hand-thrown clay vessels on a shelf" loading="lazy" decoding="async" /></figure>
          </div>
          <p><Link to="/about" label="About" className="hm-more">Read our story</Link></p>
        </div>
      </section>

      <Subscribe />
    </>
  );
}

function Subscribe() {
  const [email, setEmail] = useState(""); const [hp, setHp] = useState("");
  const [st, setSt] = useState<"idle" | "busy" | "ok" | "err">("idle");
  const go = async (e: React.FormEvent) => {
    e.preventDefault(); if (st === "busy") return; setSt("busy");
    try { const r = await fetch("/api/subscribe", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email, website: hp }) }); setSt(r.ok ? "ok" : "err"); } catch { setSt("err"); }
  };
  return (
    <section className="hm-sub" aria-labelledby="hm-sub-h">
      <h2 id="hm-sub-h">Hear about the next batch</h2>
      <p>Small batches sell out. Leave your email and we will write when something new is poured. Nothing else.</p>
      {st === "ok" ? <p className="hm-sub-ok" role="status">Thank you. We will write when the next batch is ready.</p> : (
        <form onSubmit={go} noValidate>
          <label className="hm-sub-l" htmlFor="hm-sub-e">Email address</label>
          <input id="hm-sub-e" type="email" autoComplete="email" required value={email} onChange={(e) => { setEmail(e.target.value); if (st === "err") setSt("idle"); }} placeholder="you@example.com" />
          <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" value={hp} onChange={(e) => setHp(e.target.value)} style={{ position: "absolute", left: "-9999px", width: 1, height: 1, opacity: 0 }} />
          <button type="submit" disabled={st === "busy"}>{st === "busy" ? "Saving…" : "Keep me posted"}</button>
          {st === "err" && <p className="hm-sub-err" role="alert">That did not go through. Check the address and try again.</p>}
        </form>)}
    </section>
  );
}
