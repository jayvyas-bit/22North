import { requireAdmin } from "../../../../server/admin";
import { supabaseConfigured } from "../../../../server/supabase";
import { emailReport } from "../../../../server/email-metrics";

export const dynamic = "force-dynamic";
const H = { "cache-control": "no-store" };

// Owner only (it shows revenue). ?days=7|30|90
export async function GET(req: Request) {
  if (!(await requireAdmin(req, "settings.manage"))) return Response.json({ error: "forbidden" }, { status: 403, headers: H });
  if (!supabaseConfigured()) return Response.json({ ready: false }, { headers: H });
  const d = Number(new URL(req.url).searchParams.get("days"));
  return Response.json(await emailReport([7, 30, 90].includes(d) ? d : 30), { headers: H });
}
