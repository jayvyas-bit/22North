import { z } from "zod";
import { allow, tooMany } from "../../../server/ratelimit";
import { orders } from "../../../server/orders";
import { getCatalog } from "../../../server/catalog";
import { approved, addReview, reviewTokenValid, photoPrefix } from "../../../server/reviews";

export const dynamic = "force-dynamic";
const H = { "cache-control": "no-store" };
const Body = z.object({
  order: z.string().regex(/^22N-[0-9A-F]{8}$/), token: z.string().length(32), slug: z.string().min(2).max(60),
  name: z.string().trim().min(1).max(60), rating: z.number().int().min(1).max(5), body: z.string().trim().min(1).max(1200), photos: z.array(z.string().max(300)).max(3).optional(),
}).strict();

// Public: approved reviews of one product.
export async function GET(req: Request) {
  const slug = new URL(req.url).searchParams.get("slug") ?? "";
  if (!/^[a-z0-9-]{2,60}$/.test(slug)) return Response.json({ error: "invalid" }, { status: 422, headers: H });
  return Response.json(await approved(slug), { headers: { "cache-control": "public, max-age=60, s-maxage=60" } });
}
// A buyer's review. The signed link from the delivery email proves they own the order; the owner approves it before it shows.
export async function POST(req: Request) {
  if (!(await allow(req, "review", 10, 3600))) return tooMany();
  const p = Body.safeParse(await req.json().catch(() => null));
  if (!p.success) return Response.json({ error: "invalid" }, { status: 422, headers: H });
  const { order, token, slug, name, rating, body, photos } = p.data;
  if (photos?.some((u) => !u.startsWith(photoPrefix()) || u.includes(".."))) return Response.json({ error: "invalid" }, { status: 422, headers: H });
  if (!reviewTokenValid(order, token)) return Response.json({ error: "forbidden" }, { status: 403, headers: H });
  const o = await orders.get(order);
  const cat = await getCatalog();
  const item = cat.find((d) => d.slug === slug);
  if (!o || !item || !["delivered", "shipped"].includes(o.status) || !o.lines.some((l) => l.productId === item.id || l.name === item.name)) return Response.json({ error: "not_bought" }, { status: 403, headers: H });
  const r = await addReview({ slug, orderId: order, name, rating, body, photos });
  return r === "ok" ? Response.json({ ok: true }, { status: 201, headers: H }) : Response.json({ error: r }, { status: r === "exists" ? 409 : 500, headers: H });
}
