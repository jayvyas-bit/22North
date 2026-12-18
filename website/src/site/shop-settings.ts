import { z } from "zod";

// What the owner can change without a deploy. Whole rupees. The server prices every order from these, the pages only display them.
export type ShopSettings = {
  freeShippingRupees: number;
  codEnabled: boolean;
  codFeeRupees: number;
  codMaxRupees: number; // largest order that can be paid on delivery; 0 = no limit
  zoneRupees: { A: number; B: number; C: number; D: number; E: number };
};
export const DEFAULT_SETTINGS: ShopSettings = { freeShippingRupees: 599, codEnabled: true, codFeeRupees: 40, codMaxRupees: 0, zoneRupees: { A: 49, B: 69, C: 79, D: 79, E: 99 } };
const rupees = z.number().int().min(0).max(100000);
export const ShopSettingsSchema = z.object({
  freeShippingRupees: rupees, codEnabled: z.boolean(), codFeeRupees: z.number().int().min(0).max(1000), codMaxRupees: rupees,
  zoneRupees: z.object({ A: rupees, B: rupees, C: rupees, D: rupees, E: rupees }).strict(),
}).strict();
