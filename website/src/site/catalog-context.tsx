"use client";
import { createContext, useContext, type ReactNode } from "react";
import { DETAILS, type Detail } from "./product-data";
import { DEFAULT_SETTINGS, type ShopSettings } from "./shop-settings";

// The live catalogue (code defaults plus whatever the admin changed). Without a provider, as on the design canvas, the built-in products are used.
const Ctx = createContext<Detail[]>(DETAILS);
export const CatalogProvider = ({ products, children }: { products: Detail[]; children: ReactNode }) => <Ctx.Provider value={products}>{children}</Ctx.Provider>;
export const useCatalog = () => useContext(Ctx);
export const useDetail = (slug: string) => { const all = useContext(Ctx); return all.find((d) => d.slug === slug) ?? all[0]; };

// Shipping and cash-on-delivery settings the owner edits in the admin. Display only; the server prices every order.
const SetCtx = createContext<ShopSettings>(DEFAULT_SETTINGS);
export const SettingsProvider = ({ value, children }: { value: ShopSettings; children: ReactNode }) => <SetCtx.Provider value={value}>{children}</SetCtx.Provider>;
export const useShop = () => useContext(SetCtx);
