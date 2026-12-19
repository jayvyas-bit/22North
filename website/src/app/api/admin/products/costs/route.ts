import { z } from "zod";
import { requireAdmin } from "../../../../../server/admin";
import { logAdmin } from "../../../../../server/audit";
import { loadCosts } from "../../../../../server/profit";
import { supabase, supabaseConfigured } from "../../../../../server/supabase";

export const dynamic = "force-dynamic";
const H = { "cache-control": "no-store" };
const KEY = /^p\d+-\d+-0$/;
const deny = () => Response.json({ error: "forbidden" }, { status: 403, headers: H });

// Cost price per product option, in rupees. `ready` is false until the finance database update has been run.
export async function GET(req: Request) {
  if (!(await requireAdmin(req))) return deny();
  const { costs, ready } = await loadCosts();
  return Response.json({ ready, costs: Object.fromEntries([...costs].map(([k, v]) => [k, v / 100])) }, { headers: H });
}

// Save costs for some options. rupees: null clears an option's cost.
export async function PUT(req: Request) {
  const who = await requireAdmin(req);
  if (!who) return deny();
  const p = z.object({ costs: z.array(z.object({ key: z.string().regex(KEY), rupees: z.number().min(0).max(1_000_000).nullable() }).strict()).min(1).max(100) }).strict().safeParse(await req.json().catch(() => null));
  if (!p.success || !supabaseConfigured()) return Response.json({ error: "invalid" }, { status: 422, headers: H });
  const set = p.data.costs.filter((c) => c.rupees !== null).map((c) => ({ line_key: c.key, cost_paise: Math.round(c.rupees! * 100), updated_at: new Date().toISOString() }));
  const clear = p.data.costs.filter((c) => c.rupees === null).map((c) => c.key);
  const fail = (e: { message: string }) => Response.json({ error: /product_costs/.test(e.message) ? "needs_update" : "failed" }, { status: 500, headers: H });
  if (set.length) { const { error } = await supabase().from("product_costs").upsert(set); if (error) return fail(error); }
  if (clear.length) { const { error } = await supabase().from("product_costs").delete().in("line_key", clear); if (error) return fail(error); }
  await logAdmin(who.email, "cost price", p.data.costs.map((c) => c.key).join(", "), `${set.length} set, ${clear.length} cleared`);
  return Response.json({ ok: true }, { headers: H });
}
