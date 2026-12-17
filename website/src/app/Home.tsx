"use client";
import PageChrome from "../site/PageChrome";
import HomeBody from "../site/HomeBody";

const img = { hero: "/assets/incense-lit.jpg", candle: "/assets/candle-22n.webp", incense: "/assets/bamboo.jpg", dhoop: "/assets/terracotta.jpg", potter: "/assets/potter.jpg", flowers: "/assets/flowers-ritual.jpg", shelves: "/assets/clay-shelves.jpg" };
export default function Home() { return <PageChrome active="home"><HomeBody img={img} /></PageChrome>; }
