import type { MetadataRoute } from "next";
import { DETAILS } from "../site/product-data";
import { INFO } from "../site/info-pages";
const SITE = process.env.NEXT_PUBLIC_SITE_URL ?? "https://22north-website.vercel.app";
export default function sitemap(): MetadataRoute.Sitemap {
  const pages = ["", "/collections", "/about", "/find", "/contact", "/track"];
  return [...pages.map((p) => ({ url: SITE + p })), ...DETAILS.map((d) => ({ url: `${SITE}/products/${d.slug}` })), ...INFO.map((i) => ({ url: `${SITE}/${i.slug}` }))];
}
