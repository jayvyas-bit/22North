"use client";
import PageChrome from "../../site/PageChrome";
import type { Info } from "../../site/info-pages";

export default function InfoView({ info }: { info: Info }) {
  return (
    <PageChrome>
      
      <h1>{info.title}</h1>
      <p className="cx-lede">{info.intro}</p>
      <div className="cx-prose">
        {info.sections.map((s) => <section key={s.h}><h2>{s.h}</h2>{s.p.map((t) => <p key={t}>{t}</p>)}</section>)}
      </div>
    </PageChrome>
  );
}
