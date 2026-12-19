import { requireAdmin } from "../../../../server/admin";
import { supabase, supabaseConfigured } from "../../../../server/supabase";

export const dynamic = "force-dynamic";
const H = { "cache-control": "no-store" };

// Everyone who left their email on the home page, newest first.
export async function GET(req: Request) {
  if (!(await requireAdmin(req, "customers.view"))) return Response.json({ error: "forbidden" }, { status: 403, headers: H });
  if (!supabaseConfigured()) return Response.json({ people: [] }, { headers: H });
  const { data, error } = await supabase().from("subscribers").select("email,created_at").order("created_at", { ascending: false }).limit(5000);
  if (error) return Response.json({ people: [], needsMigration: true }, { headers: H });
  return Response.json({ people: (data ?? []).map((r) => ({ email: r.email, at: r.created_at })) }, { headers: H });
}
