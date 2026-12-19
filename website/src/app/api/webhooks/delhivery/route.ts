import { after } from "next/server";
import { sendShipped, sendDelivered } from "../../../../server/email";
import { orders } from "../../../../server/orders";
import { mapStatus, webhookAuthOk } from "../../../../server/delhivery";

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
  if (!/^22N-[0-9A-F]{8}$/.test(id) || !next) return new Response("ok"); // other events: acknowledge and ignore
  const o = await orders.get(id);
  if (!o || !o.trackingRef || o.trackingRef !== String(sh?.AWB ?? "")) return new Response("ok"); // not ours, or a different shipment
  if (next === "shipped" && ["paid", "placed", "packed"].includes(o.status)) {
    await orders.update(id, { status: "shipped" });
    after(async () => { const fresh = await orders.get(id); if (fresh) await sendShipped(fresh); });
  } else if (next === "delivered" && ["paid", "placed", "packed", "shipped"].includes(o.status)) {
    await orders.update(id, { status: "delivered" });
    after(async () => { const fresh = await orders.get(id); if (fresh) await sendDelivered(fresh); });
  }
  return new Response("ok");
}
