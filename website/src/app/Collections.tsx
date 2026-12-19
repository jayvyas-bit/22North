"use client";
import CollectionsPage from "../site/CollectionsPage";
import { useCatalog } from "../site/catalog-context";
import { useShell } from "./Shell";

export default function Collections() {
  const { width, footer, go } = useShell();
  const catalog = useCatalog();
  return <CollectionsPage persist width={width} footer={footer} onCheckout={(to) => go("Checkout", to === "bag" ? "/checkout" : "/checkout#pay")} onOpenProduct={(id) => { const d = catalog.find((x) => x.id === id); if (d) go(d.name, `/products/${d.slug}`); }} />;
}
