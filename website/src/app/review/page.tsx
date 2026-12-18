import type { Metadata } from "next";
import Review from "./Review";
export const metadata: Metadata = { title: "Review your order", robots: { index: false } };
export default function Page() { return <Review />; }
