"use client";
import { inr } from "../../lib/money";
import { useSearchParams } from "next/navigation";
import PageChrome from "../../site/PageChrome";
import Link from "../../site/Link";
import { notesText } from "../../site/product-data";
import { useCatalog } from "../../site/catalog-context";
import { INFO } from "../../site/info-pages";

export default function Search() {
  const DETAILS = useCatalog();
  const q = (useSearchParams().get("q") ?? "").trim().slice(0, 80);
  const terms = q.toLowerCase().split(/\s+/).filter(Boolean);
  const hit = (s: string) => terms.every((t) => s.toLowerCase().includes(t));
  const products = terms.length ? DETAILS.filter((d) => hit(`${d.name} ${d.type} ${d.tagline} ${d.story.join(" ")} ${notesText(d)}`)) : [];
  const pages = terms.length ? INFO.filter((i) => hit(`${i.title} ${i.intro}`)) : [];
  return (
    <PageChrome>
      <div className="cx-search">
        <div className="cx-sq">
          <h1>{q ? `“${q}”` : "Search"}</h1>
          {q && products.length + pages.length > 0 && <p className="cx-count">{products.length + pages.length} {products.length + pages.length === 1 ? "result" : "results"}</p>}
          <form className="cx-sform" role="search" action="/search" method="get">
            <label htmlFor="s-q">Search the shop</label>
            <div><input id="s-q" name="q" type="search" defaultValue={q} placeholder="Sandal, candle, dhoop…" maxLength={80} autoComplete="off" /><button type="submit">Search</button></div>
          </form>
          {q && products.length + pages.length === 0 && <p className="cx-lede">Nothing matched. Try “sandal”, “candle” or “dhoop”, or <Link to="/collections" label="Collections" className="cx-link">browse everything</Link>.</p>}
        </div>
        <div className="cx-sr">
          {!q && <p className="cx-count">Popular right now</p>}
          {(q ? products : DETAILS.slice(0, 4)).map((d) => <Link key={d.id} to={`/products/${d.slug}`} label={d.name} className="cx-res"><img src={d.cartImg} alt="" /><span><b>{d.name}</b><small>{d.type}, {inr(d.price)}</small></span></Link>)}
          {pages.map((i) => <Link key={i.slug} to={`/${i.slug}`} label={i.title} className="cx-res"><span><b>{i.title}</b><small>{i.intro}</small></span></Link>)}
        </div>
      </div>
    </PageChrome>
  );
}
