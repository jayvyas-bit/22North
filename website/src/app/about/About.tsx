"use client";
import PageChrome from "../../site/PageChrome";
import Link from "../../site/Link";

const steps: [string, string][] = [
  ["We blend", "Every blend starts with ingredients we can name: dried flowers, ground woods, warmed resins. We build a scent slowly, test it in real rooms, and change it until it is right."],
  ["We roll", "Each stick is rolled on its bamboo core by hand, the way it has been done in India for generations. Hands can feel when the paste is right in a way a machine cannot."],
  ["We cure", "Sticks and cones dry slowly in open air before they are packed. A slow cure is why they burn evenly and smell of the plant, not of smoke."],
];
const craft: [string, string][] = [
  ["Incense", "Burned in India for thousands of years, from the Vedic texts to temples and homes today."],
  ["Block printing", "Our boxes borrow from the old block-printing traditions of Gujarat and Rajasthan."],
  ["Terracotta", "Hand-thrown clay, the oldest holder there is, fired and finished by potters."],
];
const values: [string, string][] = [
  ["Real ingredients", "Plants, woods, resins and essential oils. We tell you what is in every box."],
  ["Made by hand", "Rolled, poured and packed by people, in small batches."],
  ["Made to keep", "Holders and dishes you will keep long after the last stick has burned."],
  ["Light on the earth", "Paper packaging and materials chosen to leave little behind."],
];

export default function About() {
  return (
    <PageChrome active="about">
      
      <h1>Made slowly,<br />lit gently.</h1>
      <p className="cx-lede">Incense, dhoop, candles and home decor, made by hand in Ahmedabad.</p>

      <div className="cx-cols" style={{ marginBottom: 56 }}>
        <div>
          <h2>A line of latitude, and the sun above it.</h2>
          <p className="cx-lede" style={{ margin: 0 }}>22° North crosses western India, a little south of the Tropic of Cancer. Twice a year the midday sun stands almost directly overhead. It is the light we think of when we make things: the sun that dries the flowers and cures the sticks, and the golden hour in which most of them are lit.</p>
        </div>
        <img src="/assets/potter.jpg" alt="A potter inspecting her work in the studio" style={{ width: "100%", borderRadius: 6, aspectRatio: "4/3", objectFit: "cover" }} />
      </div>

      <div className="cx-prose" style={{ marginBottom: 40 }}>
        <section>
          <h2>Incense is old. We wanted to make it with care again.</h2>
          <p>People in India have burned incense for thousands of years. It appears in the Vedic texts, in temples and in ordinary homes, and the word dhoop is as familiar as the smell itself.</p>
          <p>We started 22° North from a simple belief: a stick burned in your home should be made with the same care as anything else you keep there. So we use ingredients we can name, we work in small batches, and we make every piece by hand.</p>
        </section>
      </div>

      <h2>How it is made</h2>
      <div className="cx-steps" style={{ marginBottom: 48 }}>
        {steps.map(([t, d]) => <div className="cx-step" key={t}><div><h2 style={{ fontSize: 28 }}>{t}</h2><p>{d}</p></div></div>)}
      </div>

      <h2>We borrow from craft that has lasted.</h2>
      <div className="cx-grid" style={{ marginBottom: 48 }}>
        {craft.map(([t, d]) => <div className="cx-card" key={t}><h3>{t}</h3><p>{d}</p></div>)}
      </div>

      <h2>What we stand for</h2>
      <div className="cx-grid" style={{ marginBottom: 48 }}>
        {values.map(([t, d]) => <div className="cx-card" key={t}><h3>{t}</h3><p>{d}</p></div>)}
      </div>

      <div className="cx-cols" style={{ alignItems: "center" }}>
        <div>
          <h2>Come and see how it is made.</h2>
          <p className="cx-lede">Write to us about a studio visit, or about gifting for weddings, homes and corporate occasions.</p>
          <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
            <Link to="/contact" className="cx-btn">Write to us</Link>
            <Link to="/gifting" className="cx-btn ghost">Gifting</Link>
          </div>
        </div>
        <Link to="/craft" label="Craft" className="cx-card"><h3>The five steps</h3><p>From wax to wick, how a candle is made here.</p></Link>
      </div>
    </PageChrome>
  );
}
