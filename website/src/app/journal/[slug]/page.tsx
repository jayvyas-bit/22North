import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { POSTS } from "../../../site/journal";
import InfoView from "../../[page]/InfoView";

const SITE = process.env.NEXT_PUBLIC_SITE_URL ?? "https://22north-website.vercel.app";
export const dynamicParams = false;
export const generateStaticParams = () => POSTS.map((p) => ({ slug: p.slug }));
export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const p = POSTS.find((x) => x.slug === slug);
  return { title: p?.title, description: p?.intro };
}
export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const p = POSTS.find((x) => x.slug === slug);
  if (!p) notFound();
  const ld = { "@context": "https://schema.org", "@type": "Article", headline: p.title, description: p.intro, datePublished: p.date, url: `${SITE}/journal/${p.slug}`, publisher: { "@type": "Organization", name: "22° North" } };
  return <>
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, "\\u003c") }} />
    <InfoView info={p} />
  </>;
}
