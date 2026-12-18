import { dueCarts, markReminded, unsubToken } from "../../../../server/carts";
import { priceCart } from "../../../../server/pricing";
import { sendEmail, site } from "../../../../server/email";
import { cartReminder } from "../../../../server/email-templates";

export const dynamic = "force-dynamic";

// Sends one reminder per abandoned cart. Vercel Cron calls GET with the CRON_SECRET as a Bearer token.
async function run(req: Request) {
  if (!process.env.CRON_SECRET || req.headers.get("authorization") !== `Bearer ${process.env.CRON_SECRET}`) return new Response("no", { status: 401 });
  let sent = 0;
  for (const c of await dueCarts()) {
    const priced = await priceCart(c.items, "online");
    if ("error" in priced) { await markReminded(c.email); continue; } // something in it is gone or sold out; do not nag
    const s = site();
    const unsub = `${s.url}/api/unsubscribe?e=${encodeURIComponent(c.email)}&t=${unsubToken(c.email)}`;
    const ok = await sendEmail({ to: c.email, ...cartReminder(s, priced.lines.map((l) => ({ name: l.name, qty: l.qty })), unsub) });
    if (ok) { await markReminded(c.email); sent++; }
  }
  return Response.json({ sent });
}
export const GET = run, POST = run;
