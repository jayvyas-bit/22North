import { z } from "zod";
import { after } from "next/server";
import { allow, tooMany } from "../../../../../server/ratelimit";
import { orders } from "../../../../../server/orders";
import { signedInEmail } from "../../../../../server/stars";
import { sendCancelled } from "../../../../../server/email";
import { hasAwb } from "../../../../../server/order-flow";
import { logAdmin } from "../../../../../server/audit";
import { report } from "../../../../../server/errors";

export const dynamic = "force-dynamic";
const H = { "cache-control": "no-store" };
const Body = z.object({ action: z.enum(["confirm", "cancel"]) }).strict();
const fail = (status: number, error: string) => Response.json({ error }, { status, headers: H });

// A customer's own pay-on-delivery order, before it ships: confirm it, or cancel it. Nothing else.
// Money has not moved on these orders, so a cancel needs no refund. Paid online orders are refused here and go through the shop.
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  if (!(await allow(req, "account-order", 20, 600))) return tooMany();
  const { id } = await ctx.params;
  if (!/^22N-[0-9A-F]{8}$/.test(id)) return fail(404, "not_found");
  const email = await signedInEmail(req);
  if (!email) return fail(401, "unauthorized");
  const p = Body.safeParse(await req.json().catch(() => null));
  if (!p.success) return fail(422, "invalid");
  const o = await orders.get(id).catch(() => null);
  if (!o || o.email.toLowerCase() !== email) return fail(404, "not_found"); // someone else's order looks the same as none
  if (o.method !== "cod") return fail(409, "not_cod");
  if (!["placed", "paid"].includes(o.status) || hasAwb(o.trackingRef) || o.trackingRef) return fail(409, "too_late"); // packed, booked with a courier or moved on
  try {
    if (p.data.action === "confirm") {
      if (o.codConfirmed) return Response.json({ ok: true }, { headers: H });
      if (!(await orders.update(id, { codConfirmed: true, from: o.status }))) return fail(409, "changed");
      await logAdmin(email, "cod confirmed by customer", id, "");
      return Response.json({ ok: true }, { headers: H });
    }
    if (!(await orders.update(id, { status: "cancelled", from: o.status }))) return fail(409, "changed");
  } catch (e) { await report(e, { where: "account.order." + p.data.action, extra: { order: id } }); return fail(503, "db_failed"); }
  await logAdmin(email, "cancelled by customer", id, `${o.status} to cancelled`);
  after(async () => { const x = await orders.get(id); if (x) await sendCancelled(x, "asked"); });
  return Response.json({ ok: true }, { headers: H });
}
