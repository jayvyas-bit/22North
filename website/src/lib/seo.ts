import type { Metadata } from "next";
const IMAGE = "/assets/incense-lit.jpg";
/** Title, description, canonical and share card for a page. Without this every page would share the site-wide card title. */
export function pageMeta(title: string, description: string, path: string): Metadata {
  return {
    title, description, alternates: { canonical: path },
    openGraph: { type: "website", siteName: "22° North", locale: "en_IN", title: `${title} | 22° North`, description, url: path, images: [IMAGE] },
    twitter: { card: "summary_large_image", title: `${title} | 22° North`, description, images: [IMAGE] },
  };
}
