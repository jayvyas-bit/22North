import { z } from "zod";
import { requireAdmin } from "../../../../server/admin";
import { logAdmin } from "../../../../server/audit";
import { allow, tooMany } from "../../../../server/ratelimit";
import { emailConfigured } from "../../../../server/email";
import { supabase, supabaseConfigured } from "../../../../server/supabase";
import { loadConfig, saveConfig, loadRuns, runJobs, sentTableReady, ownerEmail } from "../../../../server/automations-io";
import { parseAuto, JOBS } from "../../../../server/automations";

export const dynamic = "force-dynamic";
export const maxDuration = 60;
const H = { "cache-control": "no-store" };
const deny = () => Response.json({ error: "forbidden" }, { status: 403, headers: H });

// Owner only (settings.manage). GET: switches, last results and what is missing. PUT: save the switches. POST: preview or run one automation now.
export async function GET(req: Request) {
  if (!(await requireAdmin(req, "settings.manage"))) return deny();
  const [config, runs, ready] = await Promise.all([loadConfig(), loadRuns(), sentTableReady()]);
  let coupons: string[] = [];
  if (supabaseConfigured()) coupons = ((await supabase().from("coupons").select("code").eq("active", true).order("code")).data ?? []).map((c) => c.code);
  return Response.json({ config, runs, coupons, canEdit: supabaseConfigured(), tableReady: ready, emailReady: emailConfigured(), ownerSet: !!ownerEmail(), cronSecretSet: !!process.env.CRON_SECRET }, { headers: H });
}
export async function PUT(req: Request) {
  const who = await requireAdmin(req, "settings.manage");
  if (!who) return deny();
  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object" || !supabaseConfigured()) return Response.json({ error: "invalid" }, { status: 422, headers: H });
  const before = await loadConfig(), next = parseAuto(body);
  if (!(await saveConfig(next))) return Response.json({ error: "failed" }, { status: 500, headers: H });
  const changed = JOBS.filter((j) => JSON.stringify(next[j]) !== JSON.stringify(before[j]));
  await logAdmin(who.email, "automations", "settings", changed.map((j) => `${j} ${next[j].on ? "on" : "off"}`).join(", ") || "no change");
  return Response.json({ ok: true, config: next }, { headers: H });
}
export async function POST(req: Request) {
  const who = await requireAdmin(req, "settings.manage");
  if (!who) return deny();
  const p = z.object({ job: z.enum(JOBS), dry: z.boolean().default(true) }).strict().safeParse(await req.json().catch(() => null));
  if (!p.success) return Response.json({ error: "invalid" }, { status: 422, headers: H });
  if (!(await allow(req, "auto-run", 20, 3600, who.email))) return tooMany();
  const cfg = await loadConfig();
  if (!p.data.dry && !cfg[p.data.job].on) return Response.json({ error: "switched_off" }, { status: 409, headers: H });
  const [r] = await runJobs({ only: p.data.job, dry: p.data.dry, force: !p.data.dry, cfg });
  if (!p.data.dry) await logAdmin(who.email, "automation run", p.data.job, `${r.status}: ${r.note}`.slice(0, 280));
  return Response.json({ result: r, runs: await loadRuns() }, { headers: H });
}
