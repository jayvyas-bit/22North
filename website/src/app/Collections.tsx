"use client";
import CollectionsPage from "../site/CollectionsPage";
import { slugFor } from "../site/catalog";
import { useShell } from "./Shell";

export default function Collections() {
  const { width, footer, go } = useShell();
  return <CollectionsPage persist width={width} footer={footer} onCheckout={() => go("Checkout", "/checkout")} onOpenProduct={(id) => go("Stone Candle", `/products/${slugFor(id)}`)} />;
}
