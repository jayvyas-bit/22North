import type { Metadata } from "next";
import { pageMeta } from "../../lib/seo";
import About from "./About";
export const metadata: Metadata = pageMeta("About", "Incense, dhoop, candles and home decor, made by hand in India. The story of 22° North.", "/about");
export default function Page() { return <About />; }
