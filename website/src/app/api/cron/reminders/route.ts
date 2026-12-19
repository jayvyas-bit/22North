import { cronAuthorized } from "../../../../server/cron";
import { dueCarts, markReminded, purgeOldCarts, unsubToken } from "../../../../server/carts";
import { expiringSoon, markStarsReminded } from "../../../../server/stars";
import { supabase, supabaseConfigured } from "../../../../server/supabase";
import { priceCart } from "../../../../server/pricing";
import { sendEmail, site } from "../../../../server/email";
import { cartReminder, ritualsExpiring } from "../../../../server/email-templates";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

// Sends one reminder per abandoned cart. Vercel Cron calls GET with the CRON_SECRET as a Bearer token.
async function run(req: Request) {
  if (!cronAuthorized(req)) return new Response("no", { status: 401 });
  let sent = 0;
  await purgeOldCarts().catch(() => {});
  for (const c of await dueCarts()) {
    const priced = await priceCart(c.items, "online");
    if ("error" in priced) { await markReminded(c.email); continue; } // something in it is gone or sold out; do not nag
    const s = site();
    const unsub = `${s.url}/api/unsubscribe?e=${encodeURIComponent(c.email)}&t=${unsubToken(c.email)}`;
    const ok = await sendEmail({ to: c.email, ...cartReminder(s, priced.lines.map((l) => ({ name: l.name, qty: l.qty })), unsub), unsubscribeUrl: unsub });
    if (ok) { await markReminded(c.email).catch(() => {}); sent++; }
  }
  // North Rituals that lapse within 7 days: one email per customer per batch.
  let starsSent = 0;
  for (const g of await expiringSoon(7).catch(() => [])) {
    if (supabaseConfigured()) { const { data: o } = await supabase().from("email_optout").select("email").eq("email", g.email).maybeSingle(); if (o) { await markStarsReminded(g.ids).catch(() => {}); continue; } }
    const s = site(), unsub = `${s.url}/api/unsubscribe?e=${encodeURIComponent(g.email)}&t=${unsubToken(g.email)}`;
    if (await sendEmail({ to: g.email, ...ritualsExpiring(s, g.paise, g.expiresAt, unsub), unsubscribeUrl: unsub })) { await markStarsReminded(g.ids).catch(() => {}); starsSent++; }
  }
  return Response.json({ sent, starsSent });
}
export const GET = run, POST = run;
