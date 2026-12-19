import { cronAuthorized } from "../../../../server/cron";
import { orders } from "../../../../server/orders";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

// Releases stock held by online orders unpaid after 35 minutes. Vercel Cron calls GET with the CRON_SECRET as a Bearer token.
async function run(req: Request) {
  if (!cronAuthorized(req)) return new Response("no", { status: 401 });
  const ids = await orders.stale(35);
  await Promise.all(ids.map((id) => orders.cancel(id).catch(() => false)));
  return Response.json({ cancelled: ids.length });
}
export const GET = run, POST = run;
