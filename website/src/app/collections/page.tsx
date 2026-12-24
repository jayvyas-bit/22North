import { pageMeta } from "../../lib/seo";
import { getCatalog } from "../../server/catalog";
import { SITE, ldString, breadcrumbLd } from "../../lib/jsonld";
import Collections from "../Collections";
export const metadata = pageMeta("Collections", "Hand-poured candles, incense, dhoop and clay decor, made in small batches in India.", "/collections");
export default async function Page() {
  const items = (await getCatalog().catch(() => [])).slice(0, 50);
  const list = { "@context": "https://schema.org", "@type": "ItemList", name: "22° North collections", itemListElement: items.map((d, i) => ({ "@type": "ListItem", position: i + 1, name: d.name, url: `${SITE}/products/${d.slug}` })) };
  const crumbs = breadcrumbLd([{ name: "Home", path: "/" }, { name: "Collections", path: "/collections" }]);
  return <>
    {items.length > 0 && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: ldString(list) }} />}
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: ldString(crumbs) }} />
    <Collections />
  </>;
}
