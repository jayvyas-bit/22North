import { after } from "next/server";
import { sendShipped, sendDelivered, sendOutForDelivery, sendDeliveryProblem } from "../../../../server/email";
import { orders } from "../../../../server/orders";
import { mapStatus, webhookAuthOk } from "../../../../server/delhivery";
import { classifyCourier } from "../../../../server/cod-risk-rules";
import { recordCourier, clearIssue } from "../../../../server/cod-risk";

export const dynamic = "force-dynamic";

// Delhivery -> us: courier scan updates. Authenticated by a shared secret (Authorization header, or ?key= on the URL).
// Safe to receive twice: a status only ever moves forward (paid/packed -> shipped -> delivered).
export async function POST(req: Request) {
  if (!webhookAuthOk(req.headers.get("authorization"), new URL(req.url).searchParams.get("key"))) return new Response("unauthorized", { status: 401 });
  let ev: any;
  try { ev = JSON.parse(await req.text()); } catch { return new Response("bad json", { status: 400 }); }
  const sh = ev?.Shipment ?? ev;
  const id = String(sh?.ReferenceNo ?? sh?.OrderId ?? "");
  const next = mapStatus(String(sh?.Status?.StatusType ?? ""), String(sh?.Status?.Status ?? ""));
  const problem = classifyCourier(String(sh?.Status?.StatusType ?? ""), String(sh?.Status?.Status ?? ""), String(sh?.Status?.Instructions ?? ""));
  if (!/^22N-[0-9A-F]{8}$/.test(id) || (!next && !problem)) return new Response("ok"); // other events: acknowledge and ignore
  const o = await orders.get(id);
  if (!o || o.courier === "shadowfax" || !o.trackingRef || o.trackingRef !== String(sh?.AWB ?? "")) return new Response("ok"); // not ours, or a different shipment
  // Undelivered (NDR) and return-to-origin (RTO) scans are flagged on the order for the COD & RTO screen; the order status itself is unchanged.
  if (problem) {
    const r = await recordCourier(id, problem.kind, problem.reason, String(sh?.Status?.StatusDateTime ?? sh?.Scans?.length ?? ""));
    // Tell the customer on the first two missed deliveries only; later ones would just be noise.
    if (r && r.ndrAttempt <= 2) after(async () => { const fresh = await orders.get(id); if (fresh) await sendDeliveryProblem(fresh, problem.reason, r.ndrAttempt); });
    return new Response("ok");
  }
  if (next === "shipped" && ["paid", "placed", "packed"].includes(o.status)) {
    await orders.update(id, { status: "shipped" });
    after(async () => { const fresh = await orders.get(id); if (fresh) await sendShipped(fresh); });
  } else if (next === "delivered" && ["paid", "placed", "packed", "shipped"].includes(o.status)) {
    await orders.update(id, { status: "delivered" });
    await clearIssue(id); // a reattempt worked: no longer an undelivered order
    after(async () => { const fresh = await orders.get(id); if (fresh) await sendDelivered(fresh); });
  }
  if (/out\s*for\s*delivery/i.test(String(sh?.Status?.Status ?? "")) && ["paid", "placed", "packed", "shipped"].includes(o.status)) after(async () => { const fresh = await orders.get(id); if (fresh && fresh.status !== "delivered") await sendOutForDelivery(fresh); });
  return new Response("ok");
}
