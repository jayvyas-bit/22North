import { priceFor } from "@/site/product-data";
import { z } from "zod";
import { requireAdmin } from "../../../../server/admin";
import { logAdmin } from "../../../../server/audit";
import { allow, tooMany } from "../../../../server/ratelimit";
import { supabase, supabaseConfigured } from "../../../../server/supabase";
import { priceCart } from "../../../../server/pricing";
import { sendEmail, site, emailConfigured } from "../../../../server/email";
import { bagOf } from "../../../../server/cart-mail";
import { cartReminder } from "../../../../server/email-templates";
import { unsubToken, markReminded } from "../../../../server/carts";
import { getCatalog } from "../../../../server/catalog";

export const dynamic = "force-dynamic";
const H = { "cache-control": "no-store" };
const DAYS = 30; // how far back the screen looks
type Item = { key: string; qty: number };

// Saved checkouts (someone typed an email and left), with what they were worth and whether they ordered afterwards.
// Reads cart_history (migration 0021, kept by a trigger); before that migration only the live abandoned_carts rows are shown.
export async function GET(req: Request) {
  if (!(await requireAdmin(req, "customers.edit"))) return Response.json({ error: "forbidden" }, { status: 403, headers: H });
  const empty = { carts: [], totals: { saved: 0, reminded: 0, recovered: 0, recoveredPaise: 0, atRiskPaise: 0 }, history: true, emailReady: emailConfigured() };
  if (!supabaseConfigured()) return Response.json(empty, { headers: H });
  const since = new Date(Date.now() - DAYS * 864e5).toISOString();
  let history = true;
  let r = await supabase().from("cart_history").select("email,items,saved_at,reminded_at").gte("saved_at", since).order("saved_at", { ascending: false }).limit(300);
  if (r.error) { history = false; r = await supabase().from("abandoned_carts").select("email,items,saved_at,reminded_at").gte("saved_at", since).order("saved_at", { ascending: false }).limit(300); }
  const rows = r.data ?? [];
  if (!rows.length) return Response.json({ ...empty, history }, { headers: H });
  const emails = rows.map((x) => x.email);
  const [cat, live, opt, ord] = await Promise.all([
    getCatalog({ includeHidden: true }),
    supabase().from("abandoned_carts").select("email").in("email", emails),
    supabase().from("email_optout").select("email").in("email", emails),
    supabase().from("orders").select("id,email,total_paise,status,created_at").in("email", emails).gte("created_at", since).not("status", "in", "(cancelled,refunded,awaiting_payment)").order("created_at", { ascending: true }),
  ]);
  const liveSet = new Set((live.data ?? []).map((x) => x.email)), optSet = new Set((opt.data ?? []).map((x) => x.email));
  const price = new Map<string, { name: string; d: (typeof cat)[number] }>();
  for (const d of cat) price.set(d.id, { name: d.name, d });
  const carts = rows.map((c) => {
    const items = (Array.isArray(c.items) ? c.items : []) as Item[];
    const lines = items.map((i) => { const p = price.get(i.key.split("-")[0]); return { name: p?.name ?? "Item no longer sold", qty: i.qty, paise: (p ? priceFor(p.d, Number(i.key.split("-")[1]) || 0) * 100 : 0) * i.qty }; });
    const won = (ord.data ?? []).find((o) => o.email === c.email && o.created_at >= c.saved_at);
    const recovered = !!won, optedOut = optSet.has(c.email);
    return {
      email: c.email, savedAt: c.saved_at, remindedAt: c.reminded_at, lines, valuePaise: lines.reduce((n, l) => n + l.paise, 0),
      recovered, orderId: won?.id ?? null, recoveredPaise: won?.total_paise ?? 0, optedOut,
      canRemind: liveSet.has(c.email) && !c.reminded_at && !recovered && !optedOut,
    };
  });
  const totals = {
    saved: carts.length, reminded: carts.filter((c) => c.remindedAt).length, recovered: carts.filter((c) => c.recovered).length,
    recoveredPaise: carts.reduce((n, c) => n + c.recoveredPaise, 0), atRiskPaise: carts.filter((c) => !c.recovered).reduce((n, c) => n + c.valuePaise, 0),
  };
  return Response.json({ carts, totals, history, emailReady: emailConfigured() }, { headers: H });
}

// "Send reminder now": the same email and the same safeguards as the scheduled reminders. One reminder per cart, nothing for people who
// unsubscribed, nothing once they have ordered, nothing if something in the bag is gone or sold out.
export async function POST(req: Request) {
  const who = await requireAdmin(req, "customers.edit");
  if (!who) return Response.json({ error: "forbidden" }, { status: 403, headers: H });
  const p = z.object({ email: z.string().trim().toLowerCase().email().max(120) }).strict().safeParse(await req.json().catch(() => null));
  if (!p.success || !supabaseConfigured()) return Response.json({ error: "invalid" }, { status: 422, headers: H });
  if (!emailConfigured()) return Response.json({ error: "email_not_set_up" }, { status: 503, headers: H });
  if (!(await allow(req, "cart-remind", 30, 3600, who.email))) return tooMany();
  const e = p.data.email, db = supabase();
  const { data: cart } = await db.from("abandoned_carts").select("email,items,saved_at,reminded_at").eq("email", e).maybeSingle();
  if (!cart) return Response.json({ error: "gone" }, { status: 404, headers: H });
  if (cart.reminded_at) return Response.json({ error: "already_reminded" }, { status: 409, headers: H });
  if ((await db.from("email_optout").select("email").eq("email", e).maybeSingle()).data) return Response.json({ error: "opted_out" }, { status: 409, headers: H });
  const { count } = await db.from("orders").select("id", { count: "exact", head: true }).eq("email", e).gte("created_at", cart.saved_at);
  if (count) return Response.json({ error: "already_ordered" }, { status: 409, headers: H });
  const priced = await priceCart(cart.items, "online");
  if ("error" in priced) return Response.json({ error: "unavailable_items" }, { status: 409, headers: H });
  // Claim it first (only if still not reminded) so two clicks cannot send two emails; give the claim back if the email fails.
  const claim = await db.from("abandoned_carts").update({ reminded_at: new Date().toISOString() }).eq("email", e).is("reminded_at", null).select("email");
  if (claim.error || !claim.data?.length) return Response.json({ error: "already_reminded" }, { status: 409, headers: H });
  const s = site(), unsub = `${s.url}/api/unsubscribe?e=${encodeURIComponent(e)}&t=${unsubToken(e)}`;
  const ok = await sendEmail({ to: e, ...cartReminder(s, await bagOf(priced, e, s.url), unsub), unsubscribeUrl: unsub, campaign: "cart-reminder" });
  if (!ok) { await db.from("abandoned_carts").update({ reminded_at: null }).eq("email", e); return Response.json({ error: "send_failed" }, { status: 502, headers: H }); }
  await markReminded(e).catch(() => {});
  await logAdmin(who.email, "cart reminder", e, "sent by hand");
  return Response.json({ ok: true }, { headers: H });
}
