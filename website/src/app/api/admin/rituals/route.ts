import { z } from "zod";
import { requireAdmin } from "../../../../server/admin";
import { logAdmin } from "../../../../server/audit";
import { supabaseConfigured } from "../../../../server/supabase";
import { adjustStars, starAdjustments, starLots } from "../../../../server/stars";
import { STAR_DAYS } from "../../../../site/stars-rule";

export const dynamic = "force-dynamic";
const H = { "cache-control": "no-store" };
const deny = () => Response.json({ error: "forbidden" }, { status: 403, headers: H });
const Email = z.string().trim().toLowerCase().email().max(120);

// One customer's North Rituals: balance, the batches and when they lapse, and what the team has changed by hand.
export async function GET(req: Request) {
  if (!(await requireAdmin(req, "customers.view"))) return deny();
  const e = Email.safeParse(new URL(req.url).searchParams.get("email"));
  if (!e.success) return Response.json({ error: "invalid" }, { status: 422, headers: H });
  const [lots, adjustments] = await Promise.all([starLots(e.data), starAdjustments(e.data)]);
  return Response.json({ balancePaise: lots.reduce((n, l) => n + l.remainingPaise, 0), lots, adjustments, days: STAR_DAYS }, { headers: H });
}

// Add or remove Rituals by hand (goodwill, or fixing a mistake). `rupees` is whole rupees: positive adds, negative removes.
export async function POST(req: Request) {
  const who = await requireAdmin(req, "customers.edit");
  if (!who) return deny();
  const p = z.object({ email: Email, rupees: z.number().int().refine((n) => n !== 0 && Math.abs(n) <= 5000), reason: z.string().trim().min(3).max(120) }).strict().safeParse(await req.json().catch(() => null));
  if (!p.success) return Response.json({ error: "invalid" }, { status: 422, headers: H });
  if (!supabaseConfigured()) return Response.json({ error: "no_database" }, { status: 503, headers: H });
  try {
    const applied = await adjustStars(p.data.email, p.data.rupees * 100, STAR_DAYS, p.data.reason, who.email);
    await logAdmin(who.email, applied >= 0 ? "rituals added" : "rituals removed", p.data.email, `${applied / 100}: ${p.data.reason}`);
    return Response.json({ ok: true, appliedPaise: applied }, { headers: H });
  } catch { return Response.json({ error: "migration_needed_or_failed" }, { status: 503, headers: H }); }
}
