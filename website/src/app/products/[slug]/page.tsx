import { notFound } from "next/navigation";
import Product from "../../Product";
import { getCatalog } from "../../../server/catalog";
import { approved } from "../../../server/reviews";
import { getSettings } from "../../../server/settings";
import { priceRange } from "../../../site/product-data";
import { skuOf } from "../../../site/sku";
import { SITE, abs, ldString, offerLd, breadcrumbLd } from "../../../lib/jsonld";

// Products added in the admin after a build are rendered the first time someone asks for them, then kept.
export const dynamicParams = true;
export async function generateStaticParams() { return (await getCatalog()).map((d) => ({ slug: d.slug })); }

const find = async (slug: string) => (await getCatalog()).find((x) => x.slug === slug);

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const d = await find(slug);
  if (!d) return {};
  const description = `${d.name} by 22° North. ${d.tagline} Free shipping at ₹${(await getSettings()).freeShippingRupees} or more.`;
  const image = d.cartImg.startsWith("http") ? d.cartImg : SITE + d.cartImg;
  return { title: d.name, description, alternates: { canonical: `/products/${d.slug}` }, openGraph: { type: "website", siteName: "22° North", locale: "en_IN", title: d.name, description, url: `/products/${d.slug}`, images: [image] }, twitter: { card: "summary_large_image", title: d.name, description, images: [image] } };
}
export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const d = await find(slug);
  if (!d) notFound();
  const st = await getSettings();
  const crumbs = breadcrumbLd([{ name: "Home", path: "/" }, { name: "Collections", path: "/collections" }, { name: d.name, path: `/products/${d.slug}` }]);
  const rv = await approved(slug).catch(() => ({ count: 0, average: 0 }));
  const ld = { "@context": "https://schema.org", "@type": "Product", name: d.name, description: d.tagline, image: abs(d.cartImg), sku: skuOf(d, st.collections), url: `${SITE}/products/${d.slug}`, brand: { "@type": "Brand", name: "22° North" }, ...(rv.count ? { aggregateRating: { "@type": "AggregateRating", ratingValue: rv.average, reviewCount: rv.count } } : {}), offers: offerLd(`${SITE}/products/${d.slug}`, priceRange(d), st) };
  return <><script type="application/ld+json" dangerouslySetInnerHTML={{ __html: ldString(ld) }} /><script type="application/ld+json" dangerouslySetInnerHTML={{ __html: ldString(crumbs) }} /><Product slug={slug} /></>;
}
