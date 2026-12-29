import { allow, tooMany } from "../../../../server/ratelimit";
import { orders } from "../../../../server/orders";
import { reviewUrl } from "../../../../server/reviews";
import { supabase, supabaseConfigured } from "../../../../server/supabase";

export const dynamic = "force-dynamic";
const H = { "cache-control": "no-store" };

// Signed-in customers see the orders placed with their (confirmed) email address. Only what the account page shows is sent: no address, phone, courier or internal flags.
export async function GET(req: Request) {
  if (!(await allow(req, "account", 60, 600))) return tooMany();
  if (!supabaseConfigured()) return Response.json({ error: "unavailable" }, { status: 503, headers: H });
  const token = /^Bearer (.+)$/.exec(req.headers.get("authorization") ?? "")?.[1];
  if (!token) return Response.json({ error: "unauthorized" }, { status: 401, headers: H });
  const { data, error } = await supabase().auth.getUser(token);
  const email = data?.user?.email;
  if (error || !email || !data.user?.email_confirmed_at) return Response.json({ error: "unauthorized" }, { status: 401, headers: H });
  const asked = Number(new URL(req.url).searchParams.get("limit")), limit = Number.isFinite(asked) ? Math.min(200, Math.max(50, Math.floor(asked))) : 50;
  const all = await orders.byEmail(email, limit + 1), list = all.slice(0, limit), more = all.length > limit;
  const last = list[0], contact = { name: last?.name ?? "", phone: (last?.phone ?? "").replace(/\D/g, "").slice(-10) };
  const lastAddress = last ? await orders.address(last.id).catch(() => null) : null;
  return Response.json({ email, contact, lastAddress, more, orders: list.map((o) => ({ id: o.id, status: o.status, method: o.method, totalPaise: o.totalPaise, subtotalPaise: o.subtotalPaise, shippingPaise: o.shippingPaise, codFeePaise: o.codFeePaise, discountPaise: o.discountPaise ?? 0, couponCode: o.couponCode ?? "", createdAt: o.createdAt, issue: o.deliveryIssue ?? null, codConfirmed: !!o.codConfirmed, addressRequested: !!o.addressRequested, shipping: !!o.trackingRef, attempts: o.ndrAttempts ?? 0, review: o.status === "delivered" ? reviewUrl("", o.id) : null, lines: o.lines.map((l) => ({ productId: l.productId, name: l.name, option: l.option, qty: l.qty, unitPaise: l.unitPaise })) })) }, { headers: H });
}
