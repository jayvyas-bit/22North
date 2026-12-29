import { allow, tooMany } from "../../../server/ratelimit";
import { againValid } from "../../../server/carts";
import { supabase, supabaseConfigured } from "../../../server/supabase";

export const dynamic = "force-dynamic";
const H = { "cache-control": "no-store" };
// Opens the items of a delivered order in the bag, for someone who followed the "refill" link in an email. The link is signed per order.
export async function GET(req: Request) {
  if (!(await allow(req, "reorder", 30, 3600))) return tooMany();
  const raw = new URL(req.url).searchParams.get("o") ?? "", i = raw.lastIndexOf("."), id = raw.slice(0, i), token = raw.slice(i + 1);
  if (i < 1 || !againValid(id, token)) return Response.json({ error: "invalid" }, { status: 403, headers: H });
  if (!supabaseConfigured()) return Response.json({ items: [] }, { headers: H });
  const o = await supabase().from("orders").select("status").eq("id", id).maybeSingle();
  if (o.data?.status !== "delivered") return Response.json({ items: [] }, { headers: H });
  const l = await supabase().from("order_lines").select("line_key,qty").eq("order_id", id);
  const items = (l.data ?? []).filter((x) => typeof x.line_key === "string" && Number.isInteger(x.qty) && x.qty > 0).map((x) => ({ key: x.line_key as string, qty: Math.min(20, x.qty as number) }));
  return Response.json({ items }, { headers: H });
}
