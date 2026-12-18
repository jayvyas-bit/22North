import type { MetadataRoute } from "next";
import { getCatalog } from "../server/catalog";
import { POSTS } from "../site/journal";
import { INFO } from "../site/info-pages";
const SITE = process.env.NEXT_PUBLIC_SITE_URL ?? "https://22north-website.vercel.app";
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const DETAILS = await getCatalog();
  const pages = ["", "/collections", "/about", "/contact", "/track", "/journal"];
  return [...pages.map((p) => ({ url: SITE + p })), ...DETAILS.map((d) => ({ url: `${SITE}/products/${d.slug}` })), ...POSTS.map((p) => ({ url: `${SITE}/journal/${p.slug}` })), ...INFO.map((i) => ({ url: `${SITE}/${i.slug}` }))];
}
