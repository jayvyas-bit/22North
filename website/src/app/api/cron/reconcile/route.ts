import { orders } from "../../../../server/orders";

export const dynamic = "force-dynamic";

// Releases stock held by online orders unpaid after 35 minutes. Vercel Cron calls GET with the CRON_SECRET as a Bearer token.
async function run(req: Request) {
  if (!process.env.CRON_SECRET || req.headers.get("authorization") !== `Bearer ${process.env.CRON_SECRET}`) return new Response("no", { status: 401 });
  const ids = await orders.stale(35);
  for (const id of ids) await orders.cancel(id);
  return Response.json({ cancelled: ids.length });
}
export const GET = run, POST = run;
