import { z } from "zod";
import { allow } from "../../../server/ratelimit";

export const dynamic = "force-dynamic";

// Anonymous checkout funnel events: which step was reached and where people stopped. No values, no ids, no personal data.
const Body = z.object({
  e: z.enum(["bag_view", "pay_view", "order_try", "order_ok", "order_fail", "field_error", "leave_pay"]),
  x: z.string().regex(/^[\w-]{0,40}$/).optional(),
}).strict();

export async function POST(req: Request) {
  if (!(await allow(req, "checkout-event", 200, 600))) return new Response(null, { status: 204 });
  const p = Body.safeParse(await req.json().catch(() => null));
  if (p.success) console.log(JSON.stringify({ evt: "checkout", ...p.data }));
  return new Response(null, { status: 204 });
}
