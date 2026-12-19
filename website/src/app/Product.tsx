"use client";
import ProductPage from "../site/ProductPage";
import { useShell } from "./Shell";

export default function Product({ slug }: { slug: string }) {
  const { width, footer, go } = useShell();
  return <ProductPage key={slug} slug={slug} persist width={width} footer={footer} onCheckout={(to) => go("Checkout", to === "bag" ? "/checkout" : "/checkout#pay")} onHome={() => go("Home", "/")} onOpenProduct={(s) => go("Products", `/products/${s}`)} />;
}
