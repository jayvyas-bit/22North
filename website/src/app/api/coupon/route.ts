import { z } from "zod";
import { allow, tooMany } from "../../../server/ratelimit";
import { priceCart } from "../../../server/pricing";
import { findCoupon } from "../../../server/coupons";

export const dynamic = "force-dynamic";
const H = { "cache-control": "no-store" };
const Body = z.object({
  code: z.string().max(40), items: z.array(z.object({ key: z.string().max(40), qty: z.number().int().min(1).max(20) })).min(1).max(30),
  email: z.string().trim().toLowerCase().email().max(120).optional(), pincode: z.string().regex(/^\d{6}$/).optional(), // optional: lets first-order / one-use-per-customer codes and delivery zones be judged early
}).strict();

// Display helper for the checkout: what a code would take off this cart. The checkout API recalculates it.
// A free-shipping code answers with discountPaise = the delivery charge it removes (and freeShipping: true), so a client that only subtracts the discount still shows the right total.
export async function POST(req: Request) {
  if (!(await allow(req, "coupon", 20, 600))) return tooMany();
  const p = Body.safeParse(await req.json().catch(() => null));
  if (!p.success) return Response.json({ error: "invalid" }, { status: 422, headers: H });
  const priced = await priceCart(p.data.items, "online", p.data.pincode);
  if ("error" in priced) return Response.json({ error: "invalid" }, { status: 422, headers: H });
  const c = await findCoupon(p.data.code, priced.subtotalPaise, { email: p.data.email });
  if ("error" in c) return Response.json({ error: c.error, minRupees: c.minRupees, reason: c.reason }, { status: 422, headers: H });
  const withCode = await priceCart(p.data.items, "online", p.data.pincode, c);
  if ("error" in withCode) return Response.json({ error: "invalid" }, { status: 422, headers: H });
  if (!withCode.couponCode) return Response.json({ error: "invalid", reason: "not_applicable" }, { status: 422, headers: H }); // nothing in the bag qualifies
  const freeShipping = c.kind === "shipping";
  return Response.json({ code: c.code, discountPaise: freeShipping ? priced.shippingPaise : withCode.discountPaise, freeShipping }, { headers: H });
}
