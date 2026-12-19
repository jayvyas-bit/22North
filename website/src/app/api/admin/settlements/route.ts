import { z } from "zod";
import { requireAdmin } from "../../../../server/admin";
import { logAdmin } from "../../../../server/audit";
import { loadFinanceOrders, validDate } from "../../../../server/gst";
import { buildSettlements } from "../../../../server/settlements";
import { allow, tooMany } from "../../../../server/ratelimit";
import { supabase, supabaseConfigured } from "../../../../server/supabase";

export const dynamic = "force-dynamic";
export const maxDuration = 60;
const H = { "cache-control": "no-store" };
const deny = () => Response.json({ error: "forbidden" }, { status: 403, headers: H });

// Online payments checked against Razorpay, plus cash-on-delivery orders waiting for the courier's payout.
export async function GET(req: Request) {
  if (!(await requireAdmin(req))) return deny();
  if (!(await allow(req, "admin-settle", 20, 300))) return tooMany();
  const q = new URL(req.url).searchParams;
  const from = validDate(q.get("from")), to = validDate(q.get("to"));
  if (!from || !to || from > to) return Response.json({ error: "invalid_dates" }, { status: 422, headers: H });
  try {
    const l = await loadFinanceOrders(from, to);
    const rep = await buildSettlements(l.orders, from, to);
    return Response.json({ ...rep, truncated: l.truncated, missing: l.missing }, { headers: H });
  } catch (e) {
    console.error("settlements failed", e instanceof Error ? e.message : e);
    return Response.json({ error: "failed" }, { status: 500, headers: H });
  }
}

// Mark a cash-on-delivery order as paid out by the courier (or undo it).
export async function POST(req: Request) {
  const who = await requireAdmin(req);
  if (!who) return deny();
  const p = z.object({ orderId: z.string().regex(/^22N-[0-9A-F]{8}$/), remitted: z.boolean() }).strict().safeParse(await req.json().catch(() => null));
  if (!p.success || !supabaseConfigured()) return Response.json({ error: "invalid" }, { status: 422, headers: H });
  const { data, error } = await supabase().from("orders").update({ cod_remitted_at: p.data.remitted ? new Date().toISOString() : null }).eq("id", p.data.orderId).eq("method", "cod").select("id");
  if (error) return Response.json({ error: /cod_remitted_at/.test(error.message) ? "needs_update" : "failed" }, { status: 500, headers: H });
  if (!data?.length) return Response.json({ error: "not_found" }, { status: 404, headers: H });
  await logAdmin(who.email, p.data.remitted ? "cod remitted" : "cod remitted undone", p.data.orderId);
  return Response.json({ ok: true }, { headers: H });
}
