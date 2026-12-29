import { allow, tooMany } from "../../../../server/ratelimit";
import { orders } from "../../../../server/orders";

export const dynamic = "force-dynamic";

// Order lookup needs the order id AND the email it was placed with.
export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  if (!(await allow(req, "order-lookup", 30, 600))) return tooMany();
  const { id } = await ctx.params;
  // The email travels in a header, not the URL, so it stays out of logs and browser history. The query form is still read for old links.
  const email = (req.headers.get("x-order-email") ?? new URL(req.url).searchParams.get("email") ?? "").trim().toLowerCase();
  if (!(await allow(req, "order-id", 10, 600, id))) return tooMany(); // guessing one order's email is limited per order, whoever asks
  const o = /^22N-[0-9A-F]{8}$/.test(id) ? await orders.get(id) : null;
  if (!o || !email || o.email.toLowerCase() !== email) return Response.json({ error: "not_found" }, { status: 404, headers: { "cache-control": "no-store" } });
  const { email: _e, note: _n, ...safe } = o; // the shop's private note is never shown to customers
  return Response.json(safe, { headers: { "cache-control": "no-store" } });
}
