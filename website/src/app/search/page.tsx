import { Suspense } from "react";
import type { Metadata } from "next";
import Search from "./Search";
export const metadata: Metadata = { title: "Search", robots: { index: false } };
export default function Page() { return <Suspense fallback={null}><Search /></Suspense>; }
