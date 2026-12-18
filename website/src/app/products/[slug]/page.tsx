import { notFound } from "next/navigation";
import Product from "../../Product";
import { getCatalog } from "../../../server/catalog";
import { getSettings } from "../../../server/settings";
const SITE = process.env.NEXT_PUBLIC_SITE_URL ?? "https://22north-website.vercel.app";

// Products added in the admin after a build are rendered the first time someone asks for them, then kept.
export const dynamicParams = true;
export async function generateStaticParams() { return (await getCatalog()).map((d) => ({ slug: d.slug })); }

const find = async (slug: string) => (await getCatalog()).find((x) => x.slug === slug);

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const d = await find(slug);
  if (!d) return {};
  return { title: d.name, description: `${d.name} by 22° North. ${d.tagline} Free shipping above ₹${(await getSettings()).freeShippingRupees}.` };
}
export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const d = await find(slug);
  if (!d) notFound();
  const abs = (u: string) => (u.startsWith("http") ? u : SITE + u);
  const ld = { "@context": "https://schema.org", "@type": "Product", name: d.name, description: d.tagline, image: abs(d.cartImg), brand: { "@type": "Brand", name: "22° North" }, offers: { "@type": "Offer", url: `${SITE}/products/${d.slug}`, priceCurrency: "INR", price: d.price, availability: "https://schema.org/InStock" } };
  return <><script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, "\\u003c") }} /><Product slug={slug} /></>;
}
