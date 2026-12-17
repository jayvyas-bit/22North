import type { Metadata } from "next";
import Craft from "./Craft";
export const metadata: Metadata = { title: "The craft", description: "How a 22° North candle is made, in five steps." };
export default function Page() { return <Craft />; }
