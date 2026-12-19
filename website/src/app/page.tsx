import type { Metadata } from "next";
import Home from "./Home";
import { getContent } from "../server/content";
import { pageMeta } from "../lib/seo";
const base = pageMeta("22° North", "Incense, dhoop, candles and home decor, made by hand in small batches in India.", "/");
export const metadata: Metadata = { ...base, title: { absolute: "22° North" }, openGraph: { ...base.openGraph, title: "22° North" }, twitter: { ...base.twitter, title: "22° North" } };
export default async function Page() { return <Home copy={(await getContent()).hero} />; }
