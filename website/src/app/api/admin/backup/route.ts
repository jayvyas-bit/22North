import { requireAdmin } from "../../../../server/admin";
import { logAdmin } from "../../../../server/audit";
import { allow, tooMany } from "../../../../server/ratelimit";
import { buildBackup } from "../../../../server/backup";
import { report } from "../../../../server/errors";

export const dynamic = "force-dynamic";
export const maxDuration = 60;
const H = { "cache-control": "no-store" };

// The weekly backup as CSV text: orders, customers, products, coupons. The screen zips these in the browser. Owner only: it holds customer details.
export async function GET(req: Request) {
  const who = await requireAdmin(req, "settings.manage");
  if (!who) return Response.json({ error: "forbidden" }, { status: 403, headers: H });
  if (!(await allow(req, "backup", 10, 3600, who.email))) return tooMany();
  try {
    const files = await buildBackup();
    await logAdmin(who.email, "backup downloaded", "", files.map((f) => f.name).join(", "));
    return Response.json({ files }, { headers: H });
  } catch (e) { await report(e, { where: "admin.backup" }); return Response.json({ error: "failed" }, { status: 500, headers: H }); }
}
