import { orders } from "../../../../server/orders";

export const dynamic = "force-dynamic";

// Run every ~10 min (free scheduler). Releases stock held by online orders unpaid after 30 minutes.
export async function POST(req: Request) {
  if (req.headers.get("authorization") !== `Bearer ${process.env.CRON_SECRET}` || !process.env.CRON_SECRET) return new Response("no", { status: 401 });
  const ids = await orders.stale(35);
  for (const id of ids) await orders.cancel(id);
  return Response.json({ cancelled: ids.length });
}
