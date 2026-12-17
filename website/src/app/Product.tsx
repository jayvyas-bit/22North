"use client";
import ProductPage from "../site/ProductPage";
import { useShell } from "./Shell";

export default function Product({ slug }: { slug: string }) {
  const { width, footer, go } = useShell();
  return <ProductPage key={slug} slug={slug} persist width={width} footer={footer} onCheckout={() => go("Checkout", "/checkout")} onHome={() => go("Collections", "/")} onOpenProduct={(s) => go("Products", `/products/${s}`)} />;
}
