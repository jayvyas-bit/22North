import type { Metadata } from "next";
import Invoice from "./Invoice";
export const metadata: Metadata = { title: "Invoice", robots: { index: false, follow: false } };
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <Invoice id={id} />;
}
