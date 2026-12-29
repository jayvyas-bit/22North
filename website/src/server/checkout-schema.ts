import "server-only";
import { z } from "zod";
import { fakePhone } from "../site/phone";

// No control characters (null bytes, line breaks) or right-to-left overrides in anything that ends up on a label, an email or an invoice.
const clean = (v: string) => !/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/.test(v);
const text = (max: number) => z.string().trim().min(1).max(max).refine(clean, "invalid characters");
export const CheckoutBody = z.object({
  items: z.array(z.object({ key: z.string().max(40), qty: z.number().int().min(1).max(20), bundle: z.boolean().optional() })).min(1).max(30),
  method: z.enum(["online", "cod"]),
  idempotencyKey: z.string().uuid(),
  email: z.string().trim().toLowerCase().email().max(120),
  phone: z.string().trim().regex(/^[6-9]\d{9}$/, "10-digit Indian mobile number").refine((p) => !fakePhone(p), "a real mobile number"),
  name: text(80),
  line1: text(120),
  line2: z.string().trim().max(120).refine(clean, "invalid characters").optional().default(""),
  city: text(60),
  state: text(40),
  pincode: z.string().trim().regex(/^[1-9]\d{5}$/, "6-digit pincode"),
  whatsapp: z.boolean().optional(), // ticked by the customer: may we send order updates on WhatsApp
  stars: z.boolean().optional(), // spend the signed-in customer's North Rituals (needs a sign-in token)
  coupon: z.string().trim().max(40).optional(),
  src: z.string().regex(/^[a-z0-9-]{1,40}$/).optional(), // which of our emails the customer came from in the last 7 days (the campaign name only)
  otp: z.string().max(120).optional(), // proof of a verified phone, required for cash on delivery when SMS verification is set up
}).strict();
export type CheckoutInput = z.infer<typeof CheckoutBody>;
