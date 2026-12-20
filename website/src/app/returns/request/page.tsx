import type { Metadata } from "next";
import ReturnRequest from "./ReturnRequest";
export const metadata: Metadata = { title: "Start a return", description: "Tell us if an order arrived damaged, broken or not as ordered.", robots: { index: false } };
export default function Page() { return <ReturnRequest />; }
