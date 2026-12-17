import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { INFO } from "../../site/info-pages";
import InfoView from "./InfoView";

export const dynamicParams = false;
export const generateStaticParams = () => INFO.map((i) => ({ page: i.slug }));
export async function generateMetadata({ params }: { params: Promise<{ page: string }> }): Promise<Metadata> {
  const { page } = await params;
  const i = INFO.find((x) => x.slug === page);
  return { title: i?.title, description: i?.intro };
}
export default async function Page({ params }: { params: Promise<{ page: string }> }) {
  const { page } = await params;
  const i = INFO.find((x) => x.slug === page);
  if (!i) notFound();
  return <InfoView info={i} />;
}
