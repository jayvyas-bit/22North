import { z } from "zod";
import { requireAdmin } from "../../../../server/admin";
import { supabase, supabaseConfigured } from "../../../../server/supabase";
import { DETAILS } from "../../../../site/product-data";

export const dynamic = "force-dynamic";
const H = { "cache-control": "no-store" };
const KEY = /^p\d+-\d+-0$/;

// Every product option with its tracked stock. null = not tracked (made to order, unlimited).
export async function GET(req: Request) {
  if (!(await requireAdmin(req))) return Response.json({ error: "forbidden" }, { status: 403, headers: H });
  const stock = new Map<string, number>();
  const waiting = new Map<string, number>();
  if (supabaseConfigured()) {
    const inv = await supabase().from("inventory").select("line_key,on_hand");
    for (const r of inv.data ?? []) stock.set(r.line_key, r.on_hand);
    const n = await supabase().from("notify_requests").select("line_key");
    for (const r of n.data ?? []) waiting.set(r.line_key, (waiting.get(r.line_key) ?? 0) + 1);
  }
  const items = DETAILS.flatMap((d) => (d.scents.length ? d.scents : [0]).map((sc) => {
    const key = `${d.id}-${sc}-0`;
    return { key, productId: d.id, name: d.name, type: d.type, scent: sc, pricePaise: d.price * 100, onHand: stock.has(key) ? stock.get(key)! : null, waiting: waiting.get(key) ?? 0 };
  }));
  return Response.json({ items }, { headers: H });
}

// Set the stock for one option, or pass onHand: null to stop tracking it.
export async function PATCH(req: Request) {
  if (!(await requireAdmin(req))) return Response.json({ error: "forbidden" }, { status: 403, headers: H });
  const p = z.object({ key: z.string().regex(KEY), onHand: z.number().int().min(0).max(100000).nullable() }).strict().safeParse(await req.json().catch(() => null));
  if (!p.success || !supabaseConfigured()) return Response.json({ error: "invalid" }, { status: 422, headers: H });
  if (!DETAILS.some((d) => p.data.key.startsWith(d.id + "-"))) return Response.json({ error: "unknown_item" }, { status: 422, headers: H });
  const q = p.data.onHand === null
    ? await supabase().from("inventory").delete().eq("line_key", p.data.key)
    : await supabase().from("inventory").upsert({ line_key: p.data.key, on_hand: p.data.onHand });
  if (q.error) return Response.json({ error: "failed" }, { status: 500, headers: H });
  return Response.json({ ok: true }, { headers: H });
}
