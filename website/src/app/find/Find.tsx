"use client";
import { Chip } from "../../ui";
import { useState } from "react";
import PageChrome from "../../site/PageChrome";
import Link from "../../site/Link";
import { DETAILS } from "../../site/product-data";

const WHEN: Record<string, string[]> = { Morning: ["Incense", "Dhoop"], Evening: ["Candles", "Dhoop", "Dhoop cones"], "A gift": ["Candles", "Home decor"], "For the home": ["Home decor", "Candles"] };
const FEEL = ["Soft and floral", "Warm and woody", "Deep and dark"] as const;
const KEY: Record<string, RegExp> = { "Soft and floral": /rose|jasmine|flower|musk/i, "Warm and woody": /sandal|amber|wood/i, "Deep and dark": /oud|resin|dark/i };

export default function Find() {
  const [when, setWhen] = useState<string>(""), [feel, setFeel] = useState<string>("");
  const notes = (d: (typeof DETAILS)[number]) => typeof d.notes === "string" ? d.notes : d.scents.map((sc) => (d.notes as (s: number) => string)(sc)).join(" ");
  const pool = when ? DETAILS.filter((d) => WHEN[when].includes(d.type)) : [];
  const scored = pool.map((d) => ({ d, s: feel ? (KEY[feel].test(notes(d)) ? 1 : 0) : 0 })).sort((a, b) => b.s - a.s).slice(0, 3);
  return (
    <PageChrome>
      
      <h1>Two taps.</h1>
      <p className="cx-lede">Tell us when you will light it and how you want the room to feel.</p>
      <h2>When?</h2>
      <div className="cx-chips">{Object.keys(WHEN).map((w) => <Chip key={w} selected={when === w} onClick={() => setWhen(w)}>{w}</Chip>)}</div>
      {when && <><h2>Feel?</h2><div className="cx-chips">{FEEL.map((f) => <Chip key={f} selected={feel === f} onClick={() => setFeel(f)}>{f}</Chip>)}</div></>}
      {when && feel && (
        <div aria-live="polite">
          <h2>Try these</h2>
          {scored.map(({ d, s }) => <Link key={d.id} to={`/products/${d.slug}`} label={d.name} className="cx-res"><img src={d.cartImg} alt="" /><span><b>{d.name}</b><small>{s ? "Matches your feel" : d.tagline}</small></span></Link>)}
        </div>
      )}
    </PageChrome>
  );
}
