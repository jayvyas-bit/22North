import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Confirmed from "./Confirmed";
export const metadata: Metadata = { title: "Your order", robots: { index: false } };
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^22N-[0-9A-Fa-f]{8}$/.test(id)) notFound(); // not an order number, so there is nothing to look up
  return <Confirmed id={id} />;
}
