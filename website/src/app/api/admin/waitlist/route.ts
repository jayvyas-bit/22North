import { z } from "zod";
import { requireAdmin } from "../../../../server/admin";
import { logAdmin } from "../../../../server/audit";
import { allow, tooMany } from "../../../../server/ratelimit";
import { supabase, supabaseConfigured } from "../../../../server/supabase";
import { sendBackInStock, emailConfigured } from "../../../../server/email";
import { getCatalog } from "../../../../server/catalog";
import { getSettings } from "../../../../server/settings";

export const dynamic = "force-dynamic";
const H = { "cache-control": "no-store" };
const KEY = /^p\d+-\d+-\d+$/;
const Email = z.string().trim().toLowerCase().email().max(120);

// Everyone who pressed "Tell me when it is back", grouped by product option, with how much stock there is now.
export async function GET(req: Request) {
  if (!(await requireAdmin(req, "inventory.edit"))) return Response.json({ error: "forbidden" }, { status: 403, headers: H });
  if (!supabaseConfigured()) return Response.json({ groups: [], emailReady: emailConfigured() }, { headers: H });
  const [n, inv, cat, cfg] = await Promise.all([
    supabase().from("notify_requests").select("line_key,email,created_at").order("created_at", { ascending: true }).limit(5000),
    supabase().from("inventory").select("line_key,on_hand"),
    getCatalog({ includeHidden: true }), getSettings(),
  ]);
  const stock = new Map<string, number>((inv.data ?? []).map((r) => [r.line_key, r.on_hand]));
  const by = new Map<string, { email: string; at: string }[]>();
  for (const r of n.data ?? []) by.set(r.line_key, [...(by.get(r.line_key) ?? []), { email: r.email, at: r.created_at }]);
  const groups = [...by].map(([key, people]) => {
    const m = /^(p\d+)-(\d+)-\d+$/.exec(key), d = m && cat.find((x) => x.id === m[1]), sc = m ? Number(m[2]) : 0;
    return { key, name: d?.name ?? key, option: d && d.scents.length ? cfg.fragrances[sc]?.name ?? `Scent ${sc}` : "", onHand: stock.has(key) ? stock.get(key)! : null, people, hidden: d ? false : true };
  }).sort((a, b) => b.people.length - a.people.length);
  // Recently emailed, from the activity log (the list itself is cleared once people are told).
  const log = await supabase().from("admin_log").select("detail,created_at").eq("action", "back in stock").order("created_at", { ascending: false }).limit(5);
  return Response.json({ groups, emailReady: emailConfigured(), recent: (log.data ?? []).map((x) => ({ detail: x.detail, at: x.created_at })) }, { headers: H });
}

// Emails the people waiting on one option (or just one person) and takes them off the list. Each address is claimed (deleted) BEFORE sending, so a double click
// or two admins pressing the button can never email the same person twice; an address whose email failed is put back.
export async function POST(req: Request) {
  const who = await requireAdmin(req, "inventory.edit");
  if (!who) return Response.json({ error: "forbidden" }, { status: 403, headers: H });
  const p = z.object({ lineKey: z.string().regex(KEY), email: Email.optional(), force: z.boolean().optional() }).strict().safeParse(await req.json().catch(() => null));
  if (!p.success || !supabaseConfigured()) return Response.json({ error: "invalid" }, { status: 422, headers: H });
  if (!emailConfigured()) return Response.json({ error: "email_not_set_up" }, { status: 503, headers: H });
  if (!(await allow(req, "waitlist-send", 20, 3600, who.email))) return tooMany();
  const d = (await getCatalog({ includeHidden: true })).find((x) => p.data.lineKey.startsWith(x.id + "-"));
  if (!d) return Response.json({ error: "unknown_item" }, { status: 422, headers: H });
  const inv = await supabase().from("inventory").select("on_hand").eq("line_key", p.data.lineKey).maybeSingle();
  if (inv.data && inv.data.on_hand === 0 && !p.data.force) return Response.json({ error: "still_sold_out" }, { status: 409, headers: H });
  let q = supabase().from("notify_requests").delete().eq("line_key", p.data.lineKey);
  if (p.data.email) q = q.eq("email", p.data.email);
  const claimed = await q.select("email,created_at");
  if (claimed.error) return Response.json({ error: "failed" }, { status: 500, headers: H });
  const rows = claimed.data ?? [];
  const sent: string[] = [], failed: typeof rows = [];
  for (const r of rows) (await sendBackInStock(r.email, { name: d.name, slug: d.slug, tagline: d.tagline })) ? sent.push(r.email) : failed.push(r);
  if (failed.length) await supabase().from("notify_requests").upsert(failed.map((r) => ({ line_key: p.data.lineKey, email: r.email, created_at: r.created_at })), { onConflict: "line_key,email", ignoreDuplicates: true });
  if (sent.length) await logAdmin(who.email, "back in stock", p.data.lineKey, `emailed ${sent.length} ${sent.length === 1 ? "person" : "people"} about ${d.name}`);
  return Response.json({ sent: sent.length, failed: failed.length }, { headers: H });
}

// Takes one address off the list without emailing it.
export async function DELETE(req: Request) {
  const who = await requireAdmin(req, "inventory.edit");
  if (!who) return Response.json({ error: "forbidden" }, { status: 403, headers: H });
  const p = z.object({ lineKey: z.string().regex(KEY), email: Email }).strict().safeParse(await req.json().catch(() => null));
  if (!p.success || !supabaseConfigured()) return Response.json({ error: "invalid" }, { status: 422, headers: H });
  const { error } = await supabase().from("notify_requests").delete().eq("line_key", p.data.lineKey).eq("email", p.data.email);
  return error ? Response.json({ error: "failed" }, { status: 500, headers: H }) : Response.json({ ok: true }, { headers: H });
}
