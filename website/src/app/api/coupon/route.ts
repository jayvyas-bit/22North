import { z } from "zod";
import { allow, tooMany } from "../../../server/ratelimit";
import { priceCart } from "../../../server/pricing";
import { findCoupon, discountPaise } from "../../../server/coupons";

export const dynamic = "force-dynamic";
const H = { "cache-control": "no-store" };
const Body = z.object({ code: z.string().max(40), items: z.array(z.object({ key: z.string().max(40), qty: z.number().int().min(1).max(20) })).min(1).max(30) }).strict();

// Display helper for the checkout: what a code would take off this cart. The checkout API recalculates it.
export async function POST(req: Request) {
  if (!(await allow(req, "coupon", 20, 600))) return Response.json({ error: "rate_limited" }, { status: 429, headers: H });
  const p = Body.safeParse(await req.json().catch(() => null));
  if (!p.success) return Response.json({ error: "invalid" }, { status: 422, headers: H });
  const priced = await priceCart(p.data.items, "online");
  if ("error" in priced) return Response.json({ error: "invalid" }, { status: 422, headers: H });
  const c = await findCoupon(p.data.code, priced.subtotalPaise);
  if ("error" in c) return Response.json({ error: c.error, minRupees: c.minRupees }, { status: 422, headers: H });
  return Response.json({ code: c.code, discountPaise: discountPaise(c, priced.subtotalPaise) }, { headers: H });
}
