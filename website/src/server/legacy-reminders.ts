import "server-only";
import { dueCarts, markReminded, purgeOldCarts, unsubToken } from "./carts";
import { expiringSoon, markStarsReminded } from "./stars";
import { supabase, supabaseConfigured } from "./supabase";
import { priceCart } from "./pricing";
import { bagOf } from "./cart-mail";
import { sendEmail, site } from "./email";
import { cartReminder, ritualsExpiring } from "./email-templates";

/** The reminders that were always on: one nudge per saved cart (only when `carts`), and North Rituals about to lapse. */
export async function runLegacyReminders(o: { carts: boolean; purgeDays?: number; quiet?: (email: string) => Promise<boolean>; mark?: (email: string) => Promise<void> }) {
  let sent = 0;
  await purgeOldCarts(o.purgeDays).catch(() => {});
  if (o.carts) for (const c of await dueCarts()) {
    const priced = await priceCart(c.items, "online");
    if ("error" in priced) { await markReminded(c.email); continue; } // something in it is gone or sold out; do not nag
    const s = site();
    const unsub = `${s.url}/api/unsubscribe?e=${encodeURIComponent(c.email)}&t=${unsubToken(c.email)}`;
    const ok = await sendEmail({ to: c.email, ...cartReminder(s, await bagOf(priced, c.email, s.url), unsub), unsubscribeUrl: unsub, campaign: "cart-reminder" });
    if (ok) { await markReminded(c.email).catch(() => {}); await o.mark?.(c.email).catch(() => {}); sent++; }
  }
  // North Rituals that lapse within 7 days: one email per customer per batch.
  let starsSent = 0;
  for (const g of await expiringSoon(7).catch(() => [])) {
    if (supabaseConfigured()) { const { data: o } = await supabase().from("email_optout").select("email").eq("email", g.email).maybeSingle(); if (o) { await markStarsReminded(g.ids).catch(() => {}); continue; } }
    if (o.quiet && await o.quiet(g.email).catch(() => true)) continue; // emailed this week already: stays due, tried again tomorrow
    const s = site(), unsub = `${s.url}/api/unsubscribe?e=${encodeURIComponent(g.email)}&t=${unsubToken(g.email)}`;
    if (await sendEmail({ to: g.email, ...ritualsExpiring(s, g.paise, g.expiresAt, unsub), unsubscribeUrl: unsub, campaign: "rituals-expiring" })) { await markStarsReminded(g.ids).catch(() => {}); await o.mark?.(g.email).catch(() => {}); starsSent++; }
  }
  return { sent, starsSent };
}
