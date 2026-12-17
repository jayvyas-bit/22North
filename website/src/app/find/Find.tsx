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
      <div className="cx-ritual"><div className="cx-center">
        <p className="cx-stepno">{!when ? "1 of 2" : !feel ? "2 of 2" : "Your light"}</p>
        {!when && <><h1>When will you light it?</h1><div className="cx-chips">{Object.keys(WHEN).map((w) => <Chip key={w} selected={false} onClick={() => setWhen(w)}>{w}</Chip>)}</div></>}
        {when && !feel && <><h1>How should the room feel?</h1><div className="cx-chips">{FEEL.map((f) => <Chip key={f} selected={false} onClick={() => setFeel(f)}>{f}</Chip>)}</div><p><button type="button" className="cx-back" onClick={() => setWhen("")}>Back</button></p></>}
        {when && feel && scored[0] && (
          <div aria-live="polite">
            <h1>{scored[0].d.name}</h1>
            <p className="cx-lede">{scored[0].s ? "Matches your feel." : scored[0].d.tagline}</p>
            <Link to={`/products/${scored[0].d.slug}`} label={scored[0].d.name} className="cx-res"><img src={scored[0].d.cartImg} alt="" /><span><b>See it</b><small>{notes(scored[0].d).slice(0, 80)}</small></span></Link>
            <p><button type="button" className="cx-back" onClick={() => { setWhen(""); setFeel(""); }}>Start again</button></p>
          </div>
        )}
      </div></div>
    </PageChrome>
  );
}
