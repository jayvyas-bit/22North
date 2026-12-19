"use client";
import PageChrome from "../../site/PageChrome";
import type { Info } from "../../site/info-pages";

export default function InfoView({ info }: { info: Info }) {
  return (
    <PageChrome>
      
      <h1>{info.title}</h1>
      <p className="cx-lede">{info.intro}</p>
      {info.facts && <dl className="cx-facts">{info.facts.map(([a, b]) => <div key={a}><dt>{a}</dt><dd>{b}</dd></div>)}</dl>}
      <div className="cx-prose">
        {info.sections.map((s) => <section key={s.h}><h2>{s.h}</h2>{s.p.map((t) => <p key={t}>{t}</p>)}</section>)}
      </div>
      {info.slug === "returns" && <p className="cx-closing"><a href="/returns/request"><b>Start a return</b></a> and tell us what happened. You will get a reply within 2 working days.</p>}
      <p className="cx-closing">Questions? Write to <a href="mailto:hello@22north.in">hello@22north.in</a></p>
    </PageChrome>
  );
}
