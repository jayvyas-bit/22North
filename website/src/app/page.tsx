import type { Metadata } from "next";
import PageChrome from "../site/PageChrome";
import { pageMeta } from "../lib/seo";
import ShelfHero from "../site/hero/ShelfHero";
import PaperHero from "../site/hero/PaperHero";
import Ribbon from "../site/hero/Ribbon";
import AboutScrub from "../site/hero/AboutScrub";
import Showcase from "../site/hero/Showcase";
import Products from "../site/hero/Products";
import FullVideo from "../site/hero/FullVideo";
import Faq from "../site/hero/Faq";
import { getContent } from "../server/content";
import { ENV } from "../site/env";
import { organizationLd, websiteLd, ldString } from "../lib/jsonld";
const base = pageMeta("22° North", "Incense, dhoop, candles and home decor, made by hand in small batches in India.", "/");
export const metadata: Metadata = { ...base, title: { absolute: "22° North" }, openGraph: { ...base.openGraph, title: "22° North" }, twitter: { ...base.twitter, title: "22° North" } };
const org = organizationLd({ email: process.env.NEXT_PUBLIC_BIZ_EMAIL || "hello@22north.in", phone: process.env.NEXT_PUBLIC_BIZ_PHONE, sameAs: [ENV.INSTAGRAM || "https://www.instagram.com/22north.in", ENV.YOUTUBE || "https://www.youtube.com/@22north"] });
export default async function Page() { const { faq } = await getContent(); return <><script type="application/ld+json" dangerouslySetInnerHTML={{ __html: ldString(org) }} /><script type="application/ld+json" dangerouslySetInnerHTML={{ __html: ldString(websiteLd()) }} /><PageChrome active="home"><main><ShelfHero /><Ribbon /><PaperHero bare /><AboutScrub /><Showcase /><Products /><FullVideo /><Faq items={faq} /></main></PageChrome></>; }
