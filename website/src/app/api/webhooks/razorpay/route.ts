import { after } from "next/server";
import { sendOrderConfirmation, sendOwnerAlert } from "../../../../server/email";
import { orders } from "../../../../server/orders";
import { verifySignature } from "../../../../server/razorpay";

export const dynamic = "force-dynamic";

// Razorpay -> us. The browser redirect is never proof of payment; only this signed event is.
export async function POST(req: Request) {
  const raw = await req.text(); // raw body: the signature is over these exact bytes
  if (!(await verifySignature(raw, req.headers.get("x-razorpay-signature"), process.env.RAZORPAY_WEBHOOK_SECRET ?? ""))) return new Response("bad signature", { status: 400 });
  let ev: any;
  try { ev = JSON.parse(raw); } catch { return new Response("bad json", { status: 400 }); }
  const eventId = req.headers.get("x-razorpay-event-id");
  if (!eventId) return new Response("no event id", { status: 400 });

  if (ev.event === "payment_link.paid") {
    const link = ev.payload?.payment_link?.entity;
    const pay = ev.payload?.payment?.entity;
    const orderId = link?.reference_id;
    const order = orderId ? await orders.get(orderId) : null;
    // Amount must match what we priced, or the event is ignored (and logged by Razorpay as delivered).
    if (order && link.amount_paid === order.totalPaise && (await orders.markPaid(eventId, ev.event, orderId, pay?.id ?? link.id))) {
      after(async () => { const o = await orders.get(orderId); if (o) await Promise.all([sendOrderConfirmation(o), sendOwnerAlert(o)]); });
    }
  }
  return new Response("ok");
}
