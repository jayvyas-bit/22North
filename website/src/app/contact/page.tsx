import type { Metadata } from "next";
import Contact from "./Contact";
export const metadata: Metadata = { title: "Contact", description: "Write to 22° North. We read every message." };
export default function Page() { return <Contact />; }
