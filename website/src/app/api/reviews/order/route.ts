import { allow, tooMany } from "../../../../server/ratelimit";
import { orders } from "../../../../server/orders";
import { getCatalog } from "../../../../server/catalog";
import { reviewTokenValid, reviewedSlugs } from "../../../../server/reviews";

export const dynamic = "force-dynamic";
const H = { "cache-control": "no-store" };

// What the review page lists: the products in this order, and which are already reviewed. Needs the signed link.
export async function GET(req: Request) {
  if (!(await allow(req, "review-order", 30, 3600))) return tooMany();
  const u = new URL(req.url), id = u.searchParams.get("o") ?? "", t = u.searchParams.get("t") ?? "";
  if (!/^22N-[A-Z0-9]{8}$/.test(id) || !reviewTokenValid(id, t)) return Response.json({ error: "forbidden" }, { status: 403, headers: H });
  const o = await orders.get(id);
  if (!o) return Response.json({ error: "not_found" }, { status: 404, headers: H });
  const cat = await getCatalog(), done = await reviewedSlugs(id);
  const items = [...new Map(o.lines.map((l) => [l.name, cat.find((d) => d.name === l.name)]).filter(([, d]) => d) as [string, (typeof cat)[number]][]).values()]
    .map((d) => ({ slug: d.slug, name: d.name, done: done.includes(d.slug) }));
  return Response.json({ items }, { headers: H });
}
