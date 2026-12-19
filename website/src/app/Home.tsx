"use client";
import PageChrome from "../site/PageChrome";
import HomeBody, { type HomeCopy } from "../site/HomeBody";

const img = { hero: "/assets/incense-lit.webp", candle: "/assets/candle-22n.webp", incense: "/assets/bamboo.webp", dhoop: "/assets/terracotta.webp", potter: "/assets/potter.webp", flowers: "/assets/flowers-ritual.webp", shelves: "/assets/clay-shelves.webp" };
export default function Home({ copy }: { copy?: HomeCopy }) { return <PageChrome active="home"><HomeBody img={img} copy={copy} /></PageChrome>; }
