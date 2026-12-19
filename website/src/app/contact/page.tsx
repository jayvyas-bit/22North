import type { Metadata } from "next";
import { pageMeta } from "../../lib/seo";
import Contact from "./Contact";
export const metadata: Metadata = pageMeta("Contact", "Write to 22° North. We read every message, Monday to Saturday, 10am to 6pm.", "/contact");
export default function Page() { return <Contact />; }
