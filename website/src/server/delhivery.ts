import "server-only";
import type { OrderView } from "./orders";
import { getCatalog } from "./catalog";
import { ExternalError, fetchT } from "./http";

// Delhivery (B2C "CMU" API). Docs: https://one.delhivery.com/developer-portal/documents
// Production base: https://track.delhivery.com    Staging base: https://staging-express.delhivery.com
// The pickup location must already be registered in the Delhivery panel; we send only its name.
export type Address = { name: string; phone: string; line1: string; line2: string; city: string; state: string; pincode: string };

export const delhiveryBase = () => (process.env.DELHIVERY_BASE_URL ?? "https://track.delhivery.com").replace(/\/$/, "");
export const delhiveryConfigured = () => !!(process.env.DELHIVERY_TOKEN && process.env.DELHIVERY_PICKUP_NAME);

export const delhiveryAuth = () => ({ authorization: `Token ${process.env.DELHIVERY_TOKEN}`, accept: "application/json" });
const rupees = (paise: number) => Math.round(paise) / 100;

/** Packed weight of the whole order in grams. Each product has its own weight (set in the admin); DELHIVERY_ITEM_KG only covers a product with no weight saved. Shared by every courier. */
export async function parcelGrams(o: OrderView): Promise<number> {
  const fallback = Math.round(Number(process.env.DELHIVERY_ITEM_KG ?? "0.3") * 1000) || 300;
  const w = new Map((await getCatalog({ includeHidden: true })).map((d) => [d.id, d.weightG]));
  return Math.max(100, o.lines.reduce((n, l) => n + l.qty * ((l.productId && w.get(l.productId)) || fallback), 0));
}

export async function createShipment(o: OrderView, a: Address): Promise<{ awb: string }> {
  const qty = o.lines.reduce((n, l) => n + l.qty, 0);
  const grams = await parcelGrams(o);
  const cod = o.method === "cod";
  const data = {
    shipments: [{
      name: a.name, add: [a.line1, a.line2].filter(Boolean).join(", "), pin: a.pincode, city: a.city, state: a.state, country: "India", phone: a.phone,
      order: o.id, payment_mode: cod ? "COD" : "Prepaid", cod_amount: cod ? rupees(o.totalPaise) : 0, total_amount: rupees(o.totalPaise),
      products_desc: o.lines.map((l) => `${l.name} x${l.qty}`).join(", ").slice(0, 200), quantity: qty, weight: grams,
    }],
    pickup_location: { name: process.env.DELHIVERY_PICKUP_NAME },
  };
  const res = await fetchT(`${delhiveryBase()}/api/cmu/create.json`, {
    method: "POST", headers: { ...delhiveryAuth(), "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ format: "json", data: JSON.stringify(data) }).toString(),
  }, 20_000, "Delhivery");
  const j: any = await res.json().catch(() => ({}));
  const pk = j?.packages?.[0];
  const awb = pk?.waybill;
  if (res.ok && j?.success !== false && awb && pk?.status !== "Fail") return { awb: String(awb) };
  const why = Array.isArray(pk?.remarks) ? pk.remarks.join("; ") : pk?.remarks ?? j?.rmk ?? j?.error ?? "no detail";
  throw new ExternalError(`delhivery ${res.status}: ${why}`.slice(0, 300), res.status >= 500 ? "unknown" : "definite");
}

export async function cancelShipment(awb: string): Promise<void> {
  const res = await fetchT(`${delhiveryBase()}/api/p/edit`, { method: "POST", headers: { ...delhiveryAuth(), "content-type": "application/json" }, body: JSON.stringify({ waybill: awb, cancellation: "true" }) }, 15_000, "Delhivery");
  const j: any = await res.json().catch(() => ({}));
  // Delhivery answers HTTP 200 with {"status":"Failure","error":...} for a bad waybill, so read the body, not just the status code.
  const failed = j?.status === false || /^fail/i.test(String(j?.status ?? "")) || !!j?.error;
  if (!res.ok || failed) throw new ExternalError(`delhivery cancel ${res.status}${j?.error ? `: ${j.error}` : ""}`.slice(0, 200), "definite");
}

// Delhivery pushes scan updates to a URL set up with their integration team. It has no signature scheme, so we compare a shared
// secret in constant time. It is read from the Authorization header, or from ?key= on the webhook URL if they cannot send a header.
const same = (a: string, b: string) => {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
};
export function webhookAuthOk(header: string | null, key: string | null = null): boolean {
  // The key in the URL ends up in logs, so it only works if WEBHOOK_URL_KEY=1 is set (for a courier that cannot send a header).
  if (process.env.WEBHOOK_URL_KEY !== "1") key = null;
  const want = process.env.DELHIVERY_WEBHOOK_AUTH ?? "";
  const got = (header ?? key ?? "").replace(/^(Token|Bearer)\s+/i, "");
  return !!want && !!got && same(got, want);
}

// Delhivery scan -> our order status. StatusType: UD in transit, DL delivered. Pickup pending, returns and anything else are ignored.
export const mapStatus = (statusType: string, status = ""): "shipped" | "delivered" | null => {
  const t = statusType.toUpperCase(), s = status.toLowerCase();
  // DL also covers RTO (returned to us) and DTO; only "Delivered" means the customer has it.
  if (s === "delivered") return "delivered";
  if (t === "UD" && s !== "manifested" && s !== "not picked") return "shipped";
  return null;
};
