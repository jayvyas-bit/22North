import type { Collection } from "./shop-settings";

// SKU = collection code + product number, e.g. CAN-001. Each fragrance adds a suffix: CAN-001-F2. An owner-set `sku` wins over the default.
export const SKU_RE = /^[A-Z0-9][A-Z0-9-]{2,23}$/;
const num = (id: string) => String(parseInt(id.replace(/\D/g, ""), 10) || 0).padStart(3, "0");
export const defaultSku = (type: string, id: string, collections: Collection[]) => `${collections.find((c) => c.name === type)?.code ?? "SKU"}-${num(id)}`;
export const skuOf = (d: { sku?: string; type: string; id: string }, collections: Collection[]) => d.sku || defaultSku(d.type, d.id, collections);
/** `scent` is the fragrance slot index (0-4), or null for a product with no fragrance choice. */
export const variantSku = (sku: string, scent: number | null) => scent === null ? sku : `${sku}-F${scent + 1}`;
