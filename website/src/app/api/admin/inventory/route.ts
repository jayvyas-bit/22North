import { z } from "zod";
import { requireAdmin } from "../../../../server/admin";
import { logAdmin } from "../../../../server/audit";
import { supabase, supabaseConfigured } from "../../../../server/supabase";
import { after } from "next/server";
import { sendBackInStock } from "../../../../server/email";
import { getCatalog } from "../../../../server/catalog";
import { getSettings } from "../../../../server/settings";
import { skuOf, variantSku } from "../../../../site/sku";

export const dynamic = "force-dynamic";
const H = { "cache-control": "no-store" };
const KEY = /^p\d+-\d+-0$/;

// Every product option with its tracked stock. null = not tracked (made to order, unlimited).
export async function GET(req: Request) {
  if (!(await requireAdmin(req, "staff"))) return Response.json({ error: "forbidden" }, { status: 403, headers: H });
  const hist = new URL(req.url).searchParams.get("history");
  if (hist) { // who changed this option's stock by hand, newest first (sales that take stock automatically are not listed)
    if (!KEY.test(hist) || !supabaseConfigured()) return Response.json({ history: [] }, { headers: H });
    const r = await supabase().from("admin_log").select("admin_email,detail,created_at").eq("action", "stock").eq("target", hist).order("created_at", { ascending: false }).limit(30);
    return Response.json({ history: (r.data ?? []).map((x) => ({ who: x.admin_email, detail: x.detail, at: x.created_at })) }, { headers: H });
  }
  const stock = new Map<string, number>();
  const waiting = new Map<string, number>();
  if (supabaseConfigured()) {
    const inv = await supabase().from("inventory").select("line_key,on_hand");
    for (const r of inv.data ?? []) stock.set(r.line_key, r.on_hand);
    const n = await supabase().from("notify_requests").select("line_key");
    for (const r of n.data ?? []) waiting.set(r.line_key, (waiting.get(r.line_key) ?? 0) + 1);
  }
  const [DETAILS, cfg] = [await getCatalog({ includeHidden: true }), await getSettings()];
  const items = DETAILS.flatMap((d) => (d.scents.length ? d.scents : [0]).map((sc) => {
    const key = `${d.id}-${sc}-0`;
    return { key, sku: variantSku(skuOf(d, cfg.collections), d.scents.length ? sc : null), productId: d.id, name: d.name, type: d.type, scent: sc, scentName: d.scents.length ? cfg.fragrances[sc]?.name ?? `Scent ${sc}` : "Standard", pricePaise: d.price * 100, onHand: stock.has(key) ? stock.get(key)! : null, waiting: waiting.get(key) ?? 0 };
  }));
  return Response.json({ items }, { headers: H });
}

// Set the stock for one option, or pass onHand: null to stop tracking it.
export async function PATCH(req: Request) {
  const who = await requireAdmin(req, "staff");
  if (!who) return Response.json({ error: "forbidden" }, { status: 403, headers: H });
  const p = z.object({ key: z.string().regex(KEY), onHand: z.number().int().min(0).max(100000).nullable(), reason: z.enum(["Correction", "Stock received", "Damaged or lost", "Gift or sample", "Stock count"]).optional() }).strict().safeParse(await req.json().catch(() => null));
  if (!p.success || !supabaseConfigured()) return Response.json({ error: "invalid" }, { status: 422, headers: H });
  const DETAILS = await getCatalog({ includeHidden: true });
  if (!DETAILS.some((d) => p.data.key.startsWith(d.id + "-"))) return Response.json({ error: "unknown_item" }, { status: 422, headers: H });
  const was = (await supabase().from("inventory").select("on_hand").eq("line_key", p.data.key).maybeSingle()).data?.on_hand ?? null;
  const q = p.data.onHand === null
    ? await supabase().from("inventory").delete().eq("line_key", p.data.key)
    : await supabase().from("inventory").upsert({ line_key: p.data.key, on_hand: p.data.onHand });
  if (q.error) return Response.json({ error: "failed" }, { status: 500, headers: H });
  await logAdmin(who.email, "stock", p.data.key, p.data.onHand === null ? "made to order" : `${was ?? "untracked"} to ${p.data.onHand}${p.data.reason ? " · " + p.data.reason : ""}`);
  // Restocked from nothing: tell everyone who asked to be notified, once, then clear the list.
  if (was === 0 && (p.data.onHand ?? 0) > 0) after(async () => {
    const d = DETAILS.find((x) => p.data.key.startsWith(x.id + "-"));
    const w = await supabase().from("notify_requests").select("email").eq("line_key", p.data.key);
    if (!d || !w.data?.length) return;
    const sent: string[] = [];
    for (const r of w.data) if (await sendBackInStock(r.email, { name: d.name, slug: d.slug, tagline: d.tagline })) sent.push(r.email);
    if (sent.length) await supabase().from("notify_requests").delete().eq("line_key", p.data.key).in("email", sent);
  });
  return Response.json({ ok: true }, { headers: H });
}
