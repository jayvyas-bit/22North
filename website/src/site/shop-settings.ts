import { z } from "zod";

// What the owner can change without a deploy. Whole rupees. The server prices every order from these, the pages only display them.
// Five fixed slots: a product's `scents` are indexes into this list, so the owner can rename a fragrance but not reorder or remove one.
export type Fragrance = { name: string; note: string; color: string };
export const DEFAULT_FRAGRANCES: Fragrance[] = [
  { name: "Sandalwood", note: "Warm, creamy, slow", color: "#B98B5A" },
  { name: "The White Hour", note: "Tuberose, White musk", color: "#C98F8A" },
  { name: "Oud", note: "Deep, resinous, dark", color: "#5A4636" },
  { name: "The Temple", note: "Night flowers, clean", color: "#DCC57A" },
  { name: "Vetiver", note: "Cool earth after rain", color: "#7C8466" },
];
export type ShopSettings = {
  fragrances: Fragrance[];
  freeShippingRupees: number;
  codEnabled: boolean;
  codFeeRupees: number;
  codMaxRupees: number; // largest order that can be paid on delivery; 0 = no limit
  zoneRupees: { A: number; B: number; C: number; D: number; E: number };
};
export const DEFAULT_SETTINGS: ShopSettings = { fragrances: DEFAULT_FRAGRANCES, freeShippingRupees: 599, codEnabled: true, codFeeRupees: 40, codMaxRupees: 0, zoneRupees: { A: 49, B: 69, C: 79, D: 79, E: 99 } };
const rupees = z.number().int().min(0).max(100000);
const FragranceSchema = z.object({ name: z.string().trim().min(1).max(40), note: z.string().trim().max(80), color: z.string().regex(/^#[0-9a-fA-F]{6}$/) }).strict();
// `fragrances` is optional so older saved rows, and the shipping form which does not send it, still validate; callers fill it in.
export const ShopSettingsSchema = z.object({
  fragrances: z.array(FragranceSchema).length(5).refine((a) => new Set(a.map((x) => x.name.toLowerCase())).size === 5, { message: "names_unique" }).optional(),
  freeShippingRupees: rupees, codEnabled: z.boolean(), codFeeRupees: z.number().int().min(0).max(1000), codMaxRupees: rupees,
  zoneRupees: z.object({ A: rupees, B: rupees, C: rupees, D: rupees, E: rupees }).strict(),
}).strict();
