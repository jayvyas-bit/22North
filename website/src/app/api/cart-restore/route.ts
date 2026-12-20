import { allow, tooMany } from "../../../server/ratelimit";
import { bagValid, savedCart } from "../../../server/carts";

export const dynamic = "force-dynamic";
// Opens the saved bag of someone who followed the link in a reminder email, on any device. The link is signed, so only the recipient can use it.
export async function GET(req: Request) {
  if (!(await allow(req, "cart-restore", 30, 3600))) return tooMany();
  const raw = new URL(req.url).searchParams.get("bag") ?? "", i = raw.lastIndexOf(".");
  const email = raw.slice(0, i), token = raw.slice(i + 1);
  if (i < 1 || !bagValid(email, token)) return Response.json({ error: "invalid" }, { status: 403, headers: { "cache-control": "no-store" } });
  const items = await savedCart(email);
  return Response.json({ items: items ?? [], email }, { headers: { "cache-control": "no-store" } });
}
