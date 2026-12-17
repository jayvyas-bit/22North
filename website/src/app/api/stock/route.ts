import { supabase, supabaseConfigured } from "../../../server/supabase";

export const dynamic = "force-dynamic";
// Public, read-only: remaining units for options we track. Untracked options are made to order and are not listed.
export async function GET() {
  const h = { "cache-control": "public, max-age=15" };
  if (!supabaseConfigured()) return Response.json({}, { headers: h });
  const { data } = await supabase().from("inventory").select("line_key,on_hand");
  return Response.json(Object.fromEntries((data ?? []).map((r: any) => [r.line_key, r.on_hand])), { headers: h });
}
