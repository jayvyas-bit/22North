import { z } from "zod";

// Shape of a product row saved by the admin. Same fields as Detail (product-data.ts), validated.
const img = z.string().max(300).regex(/^(\/assets\/[\w./-]+|https:\/\/[\w.-]+\/storage\/v1\/object\/public\/product-images\/[\w./-]+)$/, "image");
const vid = z.string().max(300).regex(/^https:\/\/[\w.-]+\/storage\/v1\/object\/public\/product-images\/videos\/[\w-]+\.(mp4|webm)$/, "video");
const line = (max: number) => z.string().trim().min(1).max(max);
const pair = z.tuple([line(40), line(240)]);

export const ProductData = z.object({
  sku: z.string().regex(/^[A-Z0-9][A-Z0-9-]{2,23}$/, "sku").optional(), name: line(60), title: line(60), type: line(30), tagline: line(140), note: line(80), burnLabel: line(40),
  price: z.number().int().min(1).max(500000), size: line(40), weightG: z.number().int().min(10).max(20000).optional(),
  scentPrices: z.record(z.string().regex(/^[0-4]$/), z.number().int().min(1).max(500000)).optional(),
  scents: z.array(z.number().int().min(0).max(4)).max(5).refine((a) => new Set(a).size === a.length),
  gallery: z.array(z.object({ src: img, alt: line(120), label: line(30), contain: z.boolean().optional(), video: vid.optional() })).min(1).max(8),
  cartImg: img, cartContain: z.boolean().optional(), editorial: img, editorialAlt: line(120),
  specs: z.array(pair).min(1).max(8), story: z.tuple([line(900), z.string().trim().max(900)]),
  notesLabel: line(20), notes: z.union([line(300), z.record(z.string().regex(/^[0-4]$/), line(300))]),
  burn: pair, care: pair,
  rituals: z.array(z.enum(["Morning", "Evening", "Gifting"])).max(3), tag: z.string().trim().max(20).optional(), colour: z.string().trim().max(30).optional(),
}).strict().refine((d) => !d.scentPrices || Object.keys(d.scentPrices).every((k) => d.scents.includes(Number(k))), { message: "price_for_unknown_fragrance" })
  .refine((d) => typeof d.notes === "string" || d.scents.every((s) => (d.notes as Record<string, string>)[s]), { message: "notes_per_scent" });
export type ProductDataIn = z.infer<typeof ProductData>;
export const Slug = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/).min(2).max(60);
