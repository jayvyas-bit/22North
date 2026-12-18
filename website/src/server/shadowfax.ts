import "server-only";
import type { OrderView } from "./orders";

// Shadowfax 360 "Forward Logistics" (customer delivery). Docs: https://developer.shadowfax.in/docs/forward-logistics/quickstart
// Staging base: https://dale.staging.shadowfax.in/api   Production base: https://dale.shadowfax.in/api
export type Address = { name: string; phone: string; line1: string; line2: string; city: string; state: string; pincode: string };

const base = () => (process.env.SHADOWFAX_BASE_URL ?? "https://dale.shadowfax.in/api").replace(/\/$/, "");
const pickupEnv = () => ({ name: process.env.SHADOWFAX_PICKUP_NAME, contact: process.env.SHADOWFAX_PICKUP_PHONE, address: process.env.SHADOWFAX_PICKUP_ADDRESS, city: process.env.SHADOWFAX_PICKUP_CITY, pincode: process.env.SHADOWFAX_PICKUP_PINCODE });
export const shadowfaxConfigured = () => {
  const p = pickupEnv();
  return !!(process.env.SHADOWFAX_TOKEN && p.name && p.contact && p.address && p.city && p.pincode);
};

const headers = () => ({ authorization: `Token ${process.env.SHADOWFAX_TOKEN}`, "content-type": "application/json" });
const rupees = (paise: number) => Math.round(paise) / 100;

export async function createShipment(o: OrderView, a: Address): Promise<{ awb: string }> {
  const p = pickupEnv();
  const qty = o.lines.reduce((n, l) => n + l.qty, 0);
  const weight = Math.max(0.1, Math.round(qty * Number(process.env.SHADOWFAX_ITEM_KG ?? "0.3") * 100) / 100);
  const pickup = { name: p.name, contact: p.contact, address_line_1: p.address, city: p.city, pincode: p.pincode };
  const cod = o.method === "cod";
  const body = {
    order_details: {
      client_order_id: o.id, product_value: rupees(o.subtotalPaise), payment_mode: cod ? "cod" : "prepaid",
      cod_amount: cod ? rupees(o.totalPaise) : 0, actual_weight: weight, order_service: "Regular",
    },
    customer_details: { name: a.name, contact: a.phone, address_line_1: [a.line1, a.line2, a.state].filter(Boolean).join(", "), city: a.city, pincode: a.pincode },
    pickup_details: { pickup_type: "seller", ...pickup },
    return_details: { return_type: "seller", ...pickup },
    product_details: o.lines.map((l, i) => ({ sku_name: l.name, sku_id: `${o.id}-${i + 1}`, price: rupees(l.unitPaise), category: "Home" })),
  };
  const res = await fetch(`${base()}/v3/clients/orders/`, { method: "POST", headers: headers(), body: JSON.stringify(body) });
  const j: any = await res.json().catch(() => ({}));
  // Rejections come back as HTTP 200 with message "Failure". A repeat of the same order id returns the existing AWB.
  const awb = j?.data?.awb_number ?? j?.AWB;
  if (res.ok && awb) return { awb: String(awb) };
  const why = typeof j?.errors === "string" ? j.errors : j?.errors ? JSON.stringify(j.errors) : j?.message ?? "no detail";
  throw new Error(`shadowfax ${res.status}: ${why}`.slice(0, 300));
}

export async function cancelShipment(awb: string, remarks = "Cancelled by seller"): Promise<void> {
  const res = await fetch(`${base()}/v3/clients/orders/cancel/`, { method: "POST", headers: headers(), body: JSON.stringify({ request_id: awb, cancel_remarks: remarks }) });
  if (!res.ok) throw new Error(`shadowfax cancel ${res.status}`);
}

// Shadowfax has no signature scheme: it sends the Authorization header you configure in the dashboard. Compare in constant time.
const same = (a: string, b: string) => {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
};
// Accepts the bare value or one with a "Token " / "Bearer " prefix, since the dashboard does not say which it sends.
export function webhookAuthOk(header: string | null): boolean {
  const want = process.env.SHADOWFAX_WEBHOOK_AUTH ?? "";
  if (!want || !header) return false;
  const got = header.replace(/^(Token|Bearer)\s+/i, "");
  return same(got, want);
}

// Shadowfax status_id -> our order status. Anything else is ignored.
export const mapStatus = (s: string): "shipped" | "delivered" | null =>
  s === "delivered" ? "delivered" : ["picked", "recd_at_fwd_hub", "assigned_for_delivery", "ofd", "cid", "nc", "na", "on_hold", "reopen_ndr"].includes(s) ? "shipped" : null;
