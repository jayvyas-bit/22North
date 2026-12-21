import type { MetadataRoute } from "next";
import { getCatalog } from "../server/catalog";
import { INFO } from "../site/info-pages";
const SITE = process.env.NEXT_PUBLIC_SITE_URL ?? "https://22north-website.vercel.app";
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const DETAILS = await getCatalog();
  const pages = ["", "/collections", "/about", "/contact", "/faq"];
  return [...pages.map((p) => ({ url: SITE + p })), ...DETAILS.map((d) => ({ url: `${SITE}/products/${d.slug}`, images: [d.cartImg.startsWith("http") ? d.cartImg : SITE + d.cartImg] })), ...INFO.map((i) => ({ url: `${SITE}/${i.slug}` }))];
}
