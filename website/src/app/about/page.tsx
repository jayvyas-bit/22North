import type { Metadata } from "next";
import About from "./About";
export const metadata: Metadata = { title: "About", description: "Incense, dhoop, candles and home decor, made by hand in India." };
export default function Page() { return <About />; }
