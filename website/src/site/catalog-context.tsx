"use client";
import { createContext, useContext, type ReactNode } from "react";
import { DETAILS, type Detail } from "./product-data";

// The live catalogue (code defaults plus whatever the admin changed). Without a provider, as on the design canvas, the built-in products are used.
const Ctx = createContext<Detail[]>(DETAILS);
export const CatalogProvider = ({ products, children }: { products: Detail[]; children: ReactNode }) => <Ctx.Provider value={products}>{children}</Ctx.Provider>;
export const useCatalog = () => useContext(Ctx);
export const useDetail = (slug: string) => { const all = useContext(Ctx); return all.find((d) => d.slug === slug) ?? all[0]; };
