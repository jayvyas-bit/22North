import { cronAuthorized } from "../../../../server/cron";
import { runLegacyReminders } from "../../../../server/legacy-reminders";
import { loadConfig } from "../../../../server/automations-io";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

// The older reminders, by hand or from an outside scheduler (the daily cron now does this too). Vercel Cron calls GET with the CRON_SECRET as a Bearer token.
// While the new cart automation is on it owns the cart reminders, so only North Rituals are sent here.
async function run(req: Request) {
  if (!cronAuthorized(req)) return new Response("no", { status: 401 });
  const cfg = await loadConfig().catch(() => null);
  return Response.json(await runLegacyReminders({ carts: !cfg?.cart.on, purgeDays: cfg?.cart.on && cfg.cart.second ? 7 : 3 }));
}
export const GET = run, POST = run;
