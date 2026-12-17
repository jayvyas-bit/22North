import type { Metadata } from "next";
import Find from "./Find";
export const metadata: Metadata = { title: "Find your scent", description: "Three taps to the right thing to light.", robots: { index: false, follow: false } };
export default function Page() { return <Find />; }
