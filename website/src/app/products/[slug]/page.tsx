import { notFound } from "next/navigation";
import { allSlugs } from "../../../site/catalog";
import Product from "../../Product";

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
  return <Product slug={slug} />;
}
