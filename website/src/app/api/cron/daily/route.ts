import { dailyAuthorized } from "../../../../server/cron";
import { runDaily } from "../../../../server/automations-io";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

// The one daily cron (Vercel Hobby allows two). It runs the older reminders and then each automation that is switched on, each in its own try/catch;
// the weekly backup note only acts on Sundays. Vercel Cron calls GET with `Authorization: Bearer ${CRON_SECRET}`.
async function run(req: Request) {
  if (!dailyAuthorized(req.headers.get("authorization"), process.env.CRON_SECRET, process.env.NODE_ENV)) return new Response("no", { status: 401 });
  return Response.json(await runDaily());
}
export const GET = run, POST = run;
