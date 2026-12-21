import { priceFor } from "@/site/product-data";
import { z } from "zod";
import { requireAdmin } from "../../../../server/admin";
import { logAdmin } from "../../../../server/audit";
import { supabase, supabaseConfigured } from "../../../../server/supabase";
import { after } from "next/server";
import { sendBackInStock } from "../../../../server/email";
import { getCatalog } from "../../../../server/catalog";
import { getSettings } from "../../../../server/settings";
import { skuOf, variantSku } from "../../../../site/sku";
import { allow, tooMany } from "../../../../server/ratelimit";
import { readJson } from "../../../../server/admin-input";
import { lowStockAt } from "../../../../server/order-flow";
import { report } from "../../../../server/errors";

export const dynamic = "force-dynamic";
const H = { "cache-control": "no-store" };
const KEY = /^p\d+-\d+-0$/;

// Every product option with its tracked stock. null = not tracked (made to order, unlimited).
export async function GET(req: Request) {
  if (!(await requireAdmin(req, "inventory.view"))) return Response.json({ error: "forbidden" }, { status: 403, headers: H });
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
    if (inv.error) return Response.json({ error: "failed", message: "Could not read stock from the database." }, { status: 503, headers: H });
    for (const r of inv.data ?? []) stock.set(r.line_key, r.on_hand);
    const n = await supabase().from("notify_requests").select("line_key");
    for (const r of n.data ?? []) waiting.set(r.line_key, (waiting.get(r.line_key) ?? 0) + 1);
  }
  const [DETAILS, cfg] = [await getCatalog({ includeHidden: true }), await getSettings()];
  const items = DETAILS.flatMap((d) => (d.scents.length ? d.scents : [0]).map((sc) => {
    const key = `${d.id}-${sc}-0`;
    return { key, sku: variantSku(skuOf(d, cfg.collections), d.scents.length ? sc : null), productId: d.id, name: d.name, type: d.type, scent: sc, scentName: d.scents.length ? cfg.fragrances[sc]?.name ?? `Scent ${sc}` : "Standard", pricePaise: priceFor(d, sc) * 100, onHand: stock.has(key) ? stock.get(key)! : null, waiting: waiting.get(key) ?? 0 };
  }));
  return Response.json({ items, lowAt: lowStockAt() }, { headers: H });
}

// Set the stock for one option, or pass onHand: null to stop tracking it.
// `expectedOnHand` is what the screen showed when the admin clicked (null = no count was set). If the real number is different now
// (a sale, or another admin) nothing is written and the answer is 409 "stock_changed", so a stale click can never overwrite a newer count.
export async function PATCH(req: Request) {
  const who = await requireAdmin(req, "inventory.edit");
  if (!who) return Response.json({ error: "forbidden" }, { status: 403, headers: H });
  if (!(await allow(req, "admin-stock", 120, 60))) return tooMany();
  const p = z.object({ key: z.string().regex(KEY), onHand: z.number().int().min(0).max(100000).nullable(), expectedOnHand: z.number().int().min(0).max(100000).nullable().optional(), reason: z.enum(["Correction", "Stock received", "Damaged or lost", "Gift or sample", "Stock count"]).optional() }).strict().safeParse(await readJson(req, 1000));
  if (!p.success || !supabaseConfigured()) return Response.json({ error: "invalid", message: "That change was not understood." }, { status: 422, headers: H });
  const DETAILS = await getCatalog({ includeHidden: true });
  if (!DETAILS.some((d) => p.data.key.startsWith(d.id + "-"))) return Response.json({ error: "unknown_item", message: "That product no longer exists." }, { status: 422, headers: H });
  const cur = await supabase().from("inventory").select("on_hand").eq("line_key", p.data.key).maybeSingle();
  if (cur.error) return Response.json({ error: "failed", message: "Could not read the current stock. Nothing was changed." }, { status: 503, headers: H });
  const was: number | null = cur.data?.on_hand ?? null, exp = p.data.expectedOnHand;
  const conflict = () => Response.json({ error: "stock_changed", message: `The stock changed while you were looking (it is now ${was ?? "not set"}). Nothing was saved. Check the number and try again.`, onHand: was }, { status: 409, headers: H });
  if (exp !== undefined && exp !== was) return conflict();
  try {
    let q;
    if (p.data.onHand === null) { q = supabase().from("inventory").delete().eq("line_key", p.data.key); if (exp !== undefined && exp !== null) q = q.eq("on_hand", exp); }
    else if (exp === undefined) q = supabase().from("inventory").upsert({ line_key: p.data.key, on_hand: p.data.onHand });
    else if (exp === null) q = supabase().from("inventory").insert({ line_key: p.data.key, on_hand: p.data.onHand });
    else q = supabase().from("inventory").update({ on_hand: p.data.onHand }).eq("line_key", p.data.key).eq("on_hand", exp).select("line_key");
    const r = await q;
    if (r.error) { if (r.error.code === "23505") return conflict(); throw new Error(r.error.message); }
    if (exp !== undefined && exp !== null && p.data.onHand !== null && !(r.data ?? []).length) return conflict(); // the guarded update matched nothing: a sale or another admin got there first
  } catch (e) { await report(e, { where: "admin.stock", extra: { key: p.data.key } }); return Response.json({ error: "failed", message: "Could not save stock. Nothing was changed." }, { status: 503, headers: H }); }
  await logAdmin(who.email, "stock", p.data.key, p.data.onHand === null ? "made to order" : `${was ?? "not set"} to ${p.data.onHand}${p.data.reason ? " · " + p.data.reason : ""}`);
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
