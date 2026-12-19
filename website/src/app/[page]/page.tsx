import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { INFO } from "../../site/info-pages";
import { applyPolicy } from "../../site/content-schema";
import { getContent } from "../../server/content";
import InfoView from "./InfoView";

export const dynamicParams = false;
export const generateStaticParams = () => INFO.map((i) => ({ page: i.slug }));
export async function generateMetadata({ params }: { params: Promise<{ page: string }> }): Promise<Metadata> {
  const { page } = await params;
  const base = INFO.find((x) => x.slug === page);
  const i = base && applyPolicy(base, await getContent()); // wording the owner edited in Admin > Site content
  return { title: i?.title, description: i?.intro };
}
export default async function Page({ params }: { params: Promise<{ page: string }> }) {
  const { page } = await params;
  const base = INFO.find((x) => x.slug === page);
  if (!base) notFound();
  return <InfoView info={applyPolicy(base, await getContent())} />;
}
