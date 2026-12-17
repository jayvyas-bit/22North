import { notFound } from "next/navigation";
import { allSlugs } from "../../../site/catalog";
import Product from "../../Product";
import { DETAILS } from "../../../site/product-data";
const SITE = process.env.NEXT_PUBLIC_SITE_URL ?? "https://22north-website.vercel.app";

export const dynamicParams = false;
export function generateStaticParams() { return allSlugs().map((slug) => ({ slug })); }

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const name = slug.split("-").map((w) => w[0].toUpperCase() + w.slice(1)).join(" ");
  return { title: name, description: `${name} by 22° North. Hand-made in India, free shipping above ₹599.` };
}
export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (!allSlugs().includes(slug)) notFound();
  const d = DETAILS.find((x) => x.slug === slug);
  const ld = d && { "@context": "https://schema.org", "@type": "Product", name: d.name, description: d.tagline, image: SITE + d.cartImg, brand: { "@type": "Brand", name: "22° North" }, offers: { "@type": "Offer", url: `${SITE}/products/${d.slug}`, priceCurrency: "INR", price: d.price, availability: "https://schema.org/InStock" } };
  return <>{ld && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, "\\u003c") }} />}<Product slug={slug} /></>;
}
