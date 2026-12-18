import { after } from "next/server";
import { sendShipped, sendDelivered } from "../../../../server/email";
import { orders } from "../../../../server/orders";
import { mapStatus, webhookAuthOk } from "../../../../server/shadowfax";

export const dynamic = "force-dynamic";

// Shadowfax -> us: courier status updates. Authenticated by the Authorization header set in the Shadowfax dashboard.
// Safe to receive twice: a status only ever moves forward (paid/packed -> shipped -> delivered).
export async function POST(req: Request) {
  if (!webhookAuthOk(req.headers.get("authorization"))) return new Response("unauthorized", { status: 401 });
  let ev: any;
  try { ev = JSON.parse(await req.text()); } catch { return new Response("bad json", { status: 400 }); }
  const id = String(ev?.order_id ?? "");
  const next = mapStatus(String(ev?.event ?? ""));
  if (!/^22N-[0-9A-F]{8}$/.test(id) || !next) return new Response("ok"); // other events: acknowledge and ignore
  const o = await orders.get(id);
  if (!o || !o.trackingRef || o.trackingRef !== String(ev?.awb_number ?? "")) return new Response("ok"); // not ours, or a different shipment
  if (next === "shipped" && ["paid", "placed", "packed"].includes(o.status)) {
    await orders.update(id, { status: "shipped" });
    after(async () => { const fresh = await orders.get(id); if (fresh) await sendShipped(fresh); });
  } else if (next === "delivered" && ["paid", "placed", "packed", "shipped"].includes(o.status)) {
    await orders.update(id, { status: "delivered" });
    after(async () => { const fresh = await orders.get(id); if (fresh) await sendDelivered(fresh); });
  }
  return new Response("ok");
}
