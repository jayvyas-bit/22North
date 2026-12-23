import type { Metadata } from "next";
import { pageMeta } from "../../lib/seo";
import PageChrome from "../../site/PageChrome";
import AboutTop from "../../site/about/AboutTop";
export const metadata: Metadata = pageMeta("About", "Incense, dhoop, candles and home decor, made by hand in India. The story of 22° North.", "/about");
export default function Page() { return <PageChrome active="about"><main><AboutTop /></main></PageChrome>; }
