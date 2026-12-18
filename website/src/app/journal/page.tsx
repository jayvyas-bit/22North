import type { Metadata } from "next";
import { POSTS } from "../../site/journal";
import JournalIndex from "./JournalIndex";
export const metadata: Metadata = { title: "Journal", description: "Notes on burning, caring for and choosing incense, dhoop and candles." };
export default function Page() { return <JournalIndex posts={[...POSTS].sort((a, b) => b.date.localeCompare(a.date))} />; }
