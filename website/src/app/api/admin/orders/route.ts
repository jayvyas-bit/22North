import { z } from "zod";
import { requireAdmin } from "../../../../server/admin";
import { after } from "next/server";
import { sendShipped } from "../../../../server/email";
import { orders } from "../../../../server/orders";

export const dynamic = "force-dynamic";
const H = { "cache-control": "no-store" };
const Patch = z.object({ id: z.string().regex(/^22N-[0-9A-F]{8}$/), status: z.enum(["placed", "paid", "packed", "shipped", "delivered", "cancelled", "refunded"]).optional(), trackingRef: z.string().max(80).optional() }).strict();

export async function GET(req: Request) {
  if (!(await requireAdmin(req))) return Response.json({ error: "forbidden" }, { status: 403, headers: H });
  return Response.json({ orders: await orders.list(100) }, { headers: H });
}
export async function PATCH(req: Request) {
  if (!(await requireAdmin(req))) return Response.json({ error: "forbidden" }, { status: 403, headers: H });
  const text = await req.text();
  let p: ReturnType<typeof Patch.safeParse> | null = null;
  try { if (text.length < 2000) p = Patch.safeParse(JSON.parse(text)); } catch { /* invalid */ }
  if (!p?.success) return Response.json({ error: "invalid" }, { status: 422, headers: H });
  const { id, ...patch } = p.data;
  const before = patch.status === "shipped" ? await orders.get(id) : null;
  const ok = await orders.update(id, patch);
  if (ok && before && before.status !== "shipped") after(async () => { const o = await orders.get(id); if (o) await sendShipped(o); });
  return Response.json({ ok }, { headers: H });
}
