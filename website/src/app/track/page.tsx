import type { Metadata } from "next";
import Track from "./Track";
export const metadata: Metadata = { title: "Track your order", robots: { index: false } };
export default function Page() { return <Track />; }
