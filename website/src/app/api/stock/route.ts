import { allow, tooMany } from "../../../server/ratelimit";
import { supabase, supabaseConfigured } from "../../../server/supabase";

export const dynamic = "force-dynamic";
// Public, read-only: remaining units (capped at 10, so exact stock is not published) for options we track. Untracked options are made to order and are not listed.
export async function GET(req: Request) {
  if (!(await allow(req, "stock", 120, 60))) return tooMany();
  const h = { "cache-control": "public, max-age=15" };
  if (!supabaseConfigured()) return Response.json({}, { headers: h });
  const { data } = await supabase().from("inventory").select("line_key,on_hand");
  return Response.json(Object.fromEntries((data ?? []).map((r: any) => [r.line_key, Math.min(r.on_hand, 10)])), { headers: h });
}
