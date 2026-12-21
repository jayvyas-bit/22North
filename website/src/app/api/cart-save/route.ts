import { z } from "zod";
import { allow, tooMany } from "../../../server/ratelimit";
import { priceCart } from "../../../server/pricing";
import { saveCart } from "../../../server/carts";

export const dynamic = "force-dynamic";
const Body = z.object({ email: z.string().trim().toLowerCase().email().max(120), items: z.array(z.object({ key: z.string().max(40), qty: z.number().int().min(1).max(20) })).min(1).max(30) }).strict();

// Remembers the cart of someone who typed an email at checkout, so we can send one reminder if they leave.
export async function POST(req: Request) {
  if (!(await allow(req, "cart-save", 20, 3600))) return tooMany();
  const p = Body.safeParse(await req.json().catch(() => null));
  if (!p.success) return new Response(null, { status: 204 });
  if (!(await allow(req, "cart-save-to", 20, 86400, p.data.email))) return new Response(null, { status: 204 });
  const priced = await priceCart(p.data.items, "online");
  if ("error" in priced) return new Response(null, { status: 204 });
  await saveCart(p.data.email, p.data.items).catch(() => {});
  return new Response(null, { status: 204 });
}
