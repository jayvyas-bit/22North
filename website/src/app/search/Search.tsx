"use client";
import { inr } from "../../lib/money";
import { useSearchParams } from "next/navigation";
import PageChrome from "../../site/PageChrome";
import Link from "../../site/Link";
import { notesText, priceRange } from "../../site/product-data";
import { useCatalog } from "../../site/catalog-context";
import { INFO } from "../../site/info-pages";
import { matcher, strength } from "../../lib/search-match";

export default function Search() {
  const DETAILS = useCatalog();
  const q = (useSearchParams().get("q") ?? "").trim().slice(0, 80);
  const terms = q.toLowerCase().split(/\s+/).filter(Boolean);
  const hit = matcher(q), power = strength(q), exactOnly = matcher(q, { fuzzy: false });
  // Name and type matches come first; fragrance notes and the tagline count too, but the long story text does not (it only mentions other scents in passing).
  const rank = (d: (typeof DETAILS)[number]) => hit(`${d.name} ${d.type}`) ? 0 : hit(`${d.tagline} ${notesText(d)}`) ? 1 : 2;
  const products = terms.length ? DETAILS.map((d) => ({ d, r: rank(d) })).filter((x) => x.r < 2).sort((a, b) => a.r - b.r || power(`${b.d.name} ${b.d.type}`) - power(`${a.d.name} ${a.d.type}`)).map((x) => x.d) : [];
  const pages = terms.length ? INFO.filter((i) => exactOnly(`${i.title} ${i.intro}`)) : [];
  return (
    <PageChrome>
      <div className="cx-search">
        <div className="cx-sq">
          <h1>{q ? <><span className="cx-hq">“</span>{q}”</> : "Search"}</h1>
          {q && products.length + pages.length > 0 && <p className="cx-count">{products.length + pages.length} {products.length + pages.length === 1 ? "result" : "results"}</p>}
          <form className="cx-sform" role="search" action="/search" method="get">
            <label htmlFor="s-q">Search the shop</label>
            <div><input id="s-q" name="q" type="search" defaultValue={q} placeholder="Sandal, candle, dhoop…" maxLength={80} autoComplete="off" /><button type="submit">Search</button></div>
          </form>
          {q && products.length + pages.length === 0 && <p className="cx-lede">Nothing matched. Try “sandal”, “candle” or “dhoop”, or <Link to="/collections" label="Collections" className="cx-link">browse everything</Link>.</p>}
        </div>
        <div className="cx-sr">
          {!q && <p className="cx-count">Popular right now</p>}
          {(q ? products : DETAILS.slice(0, 4)).map((d) => <Link key={d.id} to={`/products/${d.slug}`} label={d.name} className="cx-res"><img src={d.cartImg} alt="" /><span><b>{d.name}</b><small>{d.type}, {priceRange(d).varies ? "from " : ""}{inr(priceRange(d).from)}{q && rank(d) === 1 ? `, scent notes match “${q}”` : ""}</small></span></Link>)}
          {pages.map((i) => <Link key={i.slug} to={`/${i.slug}`} label={i.title} className="cx-res"><span><b>{i.title}</b><small>{i.intro}</small></span></Link>)}
        </div>
      </div>
    </PageChrome>
  );
}
