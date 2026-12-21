import { after } from "next/server";
import { sendShipped, sendDelivered, sendOutForDelivery, sendDeliveryProblem } from "../../../../server/email";
import { orders } from "../../../../server/orders";
import { mapStatus, classifyStatus, webhookAuthOk } from "../../../../server/couriers/shadowfax";
import { recordCourier, clearIssue } from "../../../../server/cod-risk";

export const dynamic = "force-dynamic";

// Shadowfax -> us: courier status updates. Authenticated by a shared secret (Authorization header, or ?key= on the URL), env SHADOWFAX_WEBHOOK_AUTH.
// Same rules as the Delhivery one: safe to receive twice, a status only moves forward (paid/packed -> shipped -> delivered),
// and only orders that were booked with Shadowfax are touched. Field names are assumptions: see ASSUMPTIONS in couriers/shadowfax.ts.
const pick = (j: any, keys: string[]): string => { for (const src of [j, j?.data, j?.order, j?.event]) for (const k of keys) { const v = src?.[k]; if (typeof v === "string" || typeof v === "number") if (String(v)) return String(v); } return ""; };

export async function POST(req: Request) {
  if (!webhookAuthOk(req.headers.get("authorization"), new URL(req.url).searchParams.get("key"))) return new Response("unauthorized", { status: 401 });
  let ev: any;
  try { ev = JSON.parse(await req.text()); } catch { return new Response("bad json", { status: 400 }); }
  const id = pick(ev, ["client_order_id", "order_id", "reference_number", "reference_no"]);
  const awb = pick(ev, ["awb_number", "awb", "waybill", "tracking_id"]);
  const status = pick(ev, ["status", "order_status", "current_status", "event"]);
  const reason = pick(ev, ["reason", "remarks", "remark", "comment"]);
  const next = mapStatus(status), problem = classifyStatus(status, reason);
  if (!/^22N-[0-9A-F]{8}$/.test(id) || (!next && !problem)) return new Response("ok"); // other events: acknowledge and ignore
  const o = await orders.get(id);
  if (!o || o.courier !== "shadowfax" || !o.trackingRef || (awb && o.trackingRef !== awb)) return new Response("ok"); // not ours, not a Shadowfax booking, or a different shipment
  if (problem) {
    const r = await recordCourier(id, problem.kind, problem.reason, pick(ev, ["updated_at", "timestamp", "event_time", "status_datetime"]) || String(status));
    // Tell the customer on the first two missed deliveries only; later ones would just be noise.
    if (r && r.ndrAttempt <= 2) after(async () => { const fresh = await orders.get(id); if (fresh) await sendDeliveryProblem(fresh, problem.reason, r.ndrAttempt); });
    return new Response("ok");
  }
  if (next === "shipped" && ["paid", "placed", "packed"].includes(o.status)) {
    await orders.update(id, { status: "shipped" });
    after(async () => { const fresh = await orders.get(id); if (fresh) await sendShipped(fresh); });
  } else if (next === "delivered" && ["paid", "placed", "packed", "shipped"].includes(o.status)) {
    await orders.update(id, { status: "delivered" });
    await clearIssue(id);
    after(async () => { const fresh = await orders.get(id); if (fresh) await sendDelivered(fresh); });
  }
  if (/out\s*for\s*delivery/i.test(status) && ["paid", "placed", "packed", "shipped"].includes(o.status)) after(async () => { const fresh = await orders.get(id); if (fresh && fresh.status !== "delivered") await sendOutForDelivery(fresh); });
  return new Response("ok");
}
