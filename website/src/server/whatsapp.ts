import "server-only";
import { report } from "./errors";
import type { OrderView } from "./orders";
import { orders } from "./orders";

// WhatsApp order updates through Meta's WhatsApp Cloud API. Off until the keys are set, so nothing changes today.
// Each message is an approved template. Set WHATSAPP_TOKEN, WHATSAPP_PHONE_ID and the template names you created in Meta.
export const whatsappConfigured = () => !!(process.env.WHATSAPP_TOKEN && process.env.WHATSAPP_PHONE_ID);

type Kind = "confirmed" | "shipped" | "delivered";
const TEMPLATE: Record<Kind, () => string | undefined> = {
  confirmed: () => process.env.WHATSAPP_TPL_CONFIRMED,
  shipped: () => process.env.WHATSAPP_TPL_SHIPPED,
  delivered: () => process.env.WHATSAPP_TPL_DELIVERED,
};

/** The template takes {{1}} the order number and {{2}} the tracking number (or the total for "confirmed"). Never throws; an order update must not fail because a message did. */
export async function sendWhatsApp(kind: Kind, o: OrderView): Promise<boolean> {
  const tpl = TEMPLATE[kind]();
  if (!whatsappConfigured() || !tpl) return false;
  try {
    if (!(await orders.whatsappOptIn(o.id))) return false; // only customers who ticked the box at checkout
    const a = await orders.address(o.id);
    if (!a || !/^[6-9]\d{9}$/.test(a.phone)) return false;
    const second = kind === "confirmed" ? `₹${Math.round(o.totalPaise / 100).toLocaleString("en-IN")}` : (o.trackingRef || "-");
    const r = await fetch(`https://graph.facebook.com/v22.0/${process.env.WHATSAPP_PHONE_ID}/messages`, {
      method: "POST",
      headers: { authorization: `Bearer ${process.env.WHATSAPP_TOKEN}`, "content-type": "application/json" },
      body: JSON.stringify({
        messaging_product: "whatsapp", to: "91" + a.phone, type: "template",
        template: { name: tpl, language: { code: "en" }, components: [{ type: "body", parameters: [{ type: "text", text: o.id }, { type: "text", text: second }] }] },
      }),
    });
    if (!r.ok) { const d = (await r.text()).slice(0, 200); console.error("whatsapp failed:", r.status, d); await report(new Error(`whatsapp ${r.status}: ${d}`), { where: "whatsapp.send", extra: { kind } }); }
    return r.ok;
  } catch (e) { console.error("whatsapp failed:", e instanceof Error ? e.message : e); return false; }
}
