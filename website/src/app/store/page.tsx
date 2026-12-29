import type { Metadata } from "next";
import { pageMeta } from "../../lib/seo";
import Store from "../../site/store/Store";
export const metadata: Metadata = pageMeta("Store", "Walk through the 22° North store: look around, pick things up and shop.", "/store");
export default function Page() { return <main><Store /></main>; }
