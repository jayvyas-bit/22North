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
// Collections group the range. A product's `type` is its collection's name, so a name is permanent once products use it; `code` prefixes SKUs.
export type Collection = { name: string; code: string; blurb: string; img?: string };
export const DEFAULT_COLLECTIONS: Collection[] = [
  { name: "Candles", code: "CAN", blurb: "Hand-poured, slow-burning" },
  { name: "Incense", code: "INC", blurb: "Hand-rolled sticks" },
  { name: "Dhoop", code: "DHP", blurb: "Traditional dhoop" },
  { name: "Dhoop cones", code: "CON", blurb: "Cones for the holder" },
  { name: "Home decor", code: "DEC", blurb: "Clay and holders" },
];
export type ShopSettings = {
  fragrances: Fragrance[];
  collections: Collection[];
  freeShippingRupees: number;
  codEnabled: boolean;
  codFeeRupees: number;
  codMaxRupees: number; // largest order that can be paid on delivery; 0 = no limit
  zoneRupees: { A: number; B: number; C: number; D: number; E: number };
  codFirstMaxRupees: number; // largest cash-on-delivery order for a customer with no earlier order; 0 = no separate limit
  prepaidKind: "off" | "flat" | "percent"; // discount for paying online
  prepaidValue: number; // rupees when flat, whole percent when percent
  prepaidCapRupees: number; // most a percent discount may take off; 0 = no cap
  gatewayFeePct: number; // payment fee used for cost estimates only (Razorpay: 2% plus 18% GST = 2.36)
  courierCostRupees: number; // what the courier charges you per parcel, for cost estimates only
};
export const DEFAULT_SETTINGS: ShopSettings = { fragrances: DEFAULT_FRAGRANCES, collections: DEFAULT_COLLECTIONS, freeShippingRupees: 599, codEnabled: true, codFeeRupees: 40, codMaxRupees: 2500, zoneRupees: { A: 49, B: 69, C: 79, D: 79, E: 99 }, codFirstMaxRupees: 1000, prepaidKind: "off", prepaidValue: 0, prepaidCapRupees: 0, gatewayFeePct: 2.36, courierCostRupees: 70 };
/** The cost-saving fields are optional when saved or sent, so rows and forms from before they existed still work; callers fill them from the defaults. */
export const withCostDefaults = <T extends Partial<ShopSettings>>(v: T) => ({ ...v, codFirstMaxRupees: v.codFirstMaxRupees ?? DEFAULT_SETTINGS.codFirstMaxRupees, prepaidKind: v.prepaidKind ?? DEFAULT_SETTINGS.prepaidKind, prepaidValue: v.prepaidValue ?? DEFAULT_SETTINGS.prepaidValue, prepaidCapRupees: v.prepaidCapRupees ?? DEFAULT_SETTINGS.prepaidCapRupees, gatewayFeePct: v.gatewayFeePct ?? DEFAULT_SETTINGS.gatewayFeePct, courierCostRupees: v.courierCostRupees ?? DEFAULT_SETTINGS.courierCostRupees });
const rupees = z.number().int().min(0).max(100000);
const FragranceSchema = z.object({ name: z.string().trim().min(1).max(40), note: z.string().trim().max(80), color: z.string().regex(/^#[0-9a-fA-F]{6}$/) }).strict();
const CollectionSchema = z.object({ name: z.string().trim().min(1).max(30), code: z.string().regex(/^[A-Z0-9]{2,5}$/), blurb: z.string().trim().max(80), img: z.string().max(300).regex(/^\/assets\/[\w./-]+$/).optional() }).strict();
// `fragrances` is optional so older saved rows, and the shipping form which does not send it, still validate; callers fill it in.
export const ShopSettingsSchema = z.object({
  fragrances: z.array(FragranceSchema).length(5).refine((a) => new Set(a.map((x) => x.name.toLowerCase())).size === 5, { message: "names_unique" }).optional(),
  collections: z.array(CollectionSchema).min(1).max(20).refine((a) => new Set(a.map((x) => x.name.toLowerCase())).size === a.length && new Set(a.map((x) => x.code)).size === a.length, { message: "unique" }).optional(),
  freeShippingRupees: rupees, codEnabled: z.boolean(), codFeeRupees: z.number().int().min(0).max(1000), codMaxRupees: rupees,
  zoneRupees: z.object({ A: rupees, B: rupees, C: rupees, D: rupees, E: rupees }).strict(),
  codFirstMaxRupees: rupees.optional(), prepaidKind: z.enum(["off", "flat", "percent"]).optional(), prepaidValue: z.number().int().min(0).max(100000).optional(), prepaidCapRupees: rupees.optional(),
  gatewayFeePct: z.number().min(0).max(10).optional(), courierCostRupees: z.number().int().min(0).max(5000).optional(),
}).strict().refine((s) => s.prepaidKind !== "percent" || (s.prepaidValue ?? 0) <= 30, { message: "percent_too_high" });
