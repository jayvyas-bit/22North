import { orders } from "../../../../server/orders";

export const dynamic = "force-dynamic";

// Order lookup needs the order id AND the email it was placed with.
export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const email = new URL(req.url).searchParams.get("email")?.trim().toLowerCase() ?? "";
  const o = /^22N-[0-9A-F]{8}$/.test(id) ? await orders.get(id) : null;
  if (!o || !email || o.email.toLowerCase() !== email) return Response.json({ error: "not_found" }, { status: 404, headers: { "cache-control": "no-store" } });
  const { email: _e, ...safe } = o;
  return Response.json(safe, { headers: { "cache-control": "no-store" } });
}
