import { requireAdmin } from "../../../../server/admin";
import { supabase, supabaseConfigured } from "../../../../server/supabase";

export const dynamic = "force-dynamic";
const H = { "cache-control": "no-store" };

export async function GET(req: Request) {
  if (!(await requireAdmin(req, "activity.view"))) return Response.json({ error: "forbidden" }, { status: 403, headers: H });
  if (!supabaseConfigured()) return Response.json({ entries: [] }, { headers: H });
  const { data } = await supabase().from("admin_log").select("id, admin_email, action, target, detail, created_at").order("created_at", { ascending: false }).limit(200);
  return Response.json({ entries: data ?? [] }, { headers: H });
}
