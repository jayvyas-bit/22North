import type { Metadata } from "next";
import Confirmed from "./Confirmed";
export const metadata: Metadata = { title: "Your order", robots: { index: false } };
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  // A mistyped link still gets a helpful page (Confirmed says it cannot find the order and points to tracking), not the 404 game.
  return <Confirmed id={id} />;
}
