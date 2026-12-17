import type { Metadata } from "next";
import Account from "./Account";
export const metadata: Metadata = { title: "Your orders", robots: { index: false } };
export default function Page() { return <Account />; }
