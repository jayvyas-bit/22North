import type { Metadata } from "next";
import PageChrome from "../../site/PageChrome";
import { pageMeta } from "../../lib/seo";
import VideoHero from "../../site/hero/VideoHero";
import Ribbon from "../../site/hero/Ribbon";
import AboutScrub from "../../site/hero/AboutScrub";
import { ENV } from "../../site/env";
import { organizationLd, websiteLd, ldString } from "../../lib/jsonld";
const base = pageMeta("22° North", "Incense, dhoop, candles and home decor, made by hand in small batches in India.", "/home-video");
export const metadata: Metadata = { ...base, robots: { index: false, follow: false }, alternates: { canonical: "/" }, title: { absolute: "22° North" }, openGraph: { ...base.openGraph, title: "22° North" }, twitter: { ...base.twitter, title: "22° North" } };
const org = organizationLd({ email: process.env.NEXT_PUBLIC_BIZ_EMAIL || "hello@22north.in", phone: process.env.NEXT_PUBLIC_BIZ_PHONE, sameAs: [ENV.INSTAGRAM || "https://www.instagram.com/22north.in", ENV.YOUTUBE || "https://www.youtube.com/@22north"] });
export default function Page() { return <><script type="application/ld+json" dangerouslySetInnerHTML={{ __html: ldString(org) }} /><script type="application/ld+json" dangerouslySetInnerHTML={{ __html: ldString(websiteLd()) }} /><PageChrome active="home"><main><VideoHero /><Ribbon /><AboutScrub /></main></PageChrome></>; }
