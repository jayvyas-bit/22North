"use client";
import PageChrome from "../../site/PageChrome";
import Link from "../../site/Link";
const STEPS: [string, string][] = [
  ["Wax", "Soy and beeswax, melted slowly and never boiled, so the scent stays soft."],
  ["Scent", "Fragrance oil is stirred in at a set temperature, then left to rest."],
  ["Pour", "Each vessel is filled by hand, one at a time, on a steady surface."],
  ["Cure", "The candle sets and rests for days. A slow cure gives an even burn and a stronger throw."],
  ["Trim the wick", "Before you light it, trim the wick to 5 mm. Every burn, the same small ritual."],
];
export default function Craft() {
  return (
    <PageChrome active="about">
      
      <h1>Five slow steps.</h1>
      <p className="cx-lede">This is how a candle gets from raw wax to the shelf by your bed.</p>
      <div className="cx-steps">{STEPS.map(([t, d]) => <div className="cx-step" key={t}><div><h2 style={{ fontSize: 28 }}>{t}</h2><p>{d}</p></div></div>)}</div>
      <div style={{ marginTop: 40 }}><Link to="/collections" label="Collections" className="cx-btn">See the collection</Link></div>
    </PageChrome>
  );
}
