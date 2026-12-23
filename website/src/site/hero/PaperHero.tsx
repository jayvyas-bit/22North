"use client";
import "./PaperHero.css";

export default function PaperHero({ line1 = "We make your home", line2 = "smell good" }: { line1?: string; line2?: string }) {
  return (
    <section className="ph" aria-label="22° North">
      <h1><span>{line1}</span><span>{line2}</span></h1>
      <img className="ph-crew" src="/hero/people.webp" width={1570} height={859} alt="Three people carrying signs for candles, incense and home objects" fetchPriority="high" decoding="async" />
    </section>
  );
}
