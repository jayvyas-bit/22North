import "server-only";
import type { OrderView } from "../orders";
import { ExternalError, fetchT } from "../http";
import { parcelGrams, type Address } from "../delhivery";
import type { Quote } from "./model";

/* ASSUMPTIONS TO VERIFY WITH SHADOWFAX
 * The Shadowfax developer site (developer.shadowfax.in) could not be read when this was written, so nothing below is confirmed against
 * their documentation. Every guess lives in THIS file. Ask your Shadowfax contact to confirm each line, then fix the matching constant:
 *  1. Base address: no default on purpose. You set SHADOWFAX_BASE_URL (the production address they give you).
 *  2. Sign-in: header "Authorization: Token <SHADOWFAX_TOKEN>". If they use another word (Bearer, Basic) set SHADOWFAX_AUTH_SCHEME.
 *  3. Paths (override with SHADOWFAX_QUOTE_PATH, SHADOWFAX_CREATE_PATH, SHADOWFAX_CANCEL_PATH): quote POST /api/v1/rate-calculator,
 *     book POST /api/v1/orders, cancel POST /api/v1/orders/cancel. All JSON in, JSON out.
 *  4. Weight is sent in grams (set SHADOWFAX_WEIGHT_UNIT=kg if they want kilograms). Money is rupees in and out; we convert to whole paise.
 *  5. Cash on delivery: unknown. Treated as NOT supported unless SHADOWFAX_COD=1. We never book a COD order with Shadowfax while it is off.
 *  6. A failure can come back as HTTP 200 with message "Failure" (or success:false / status:false). We treat all of these as a refusal.
 *  7. Booking answer: the tracking number is looked for under awb_number, awb, waybill, tracking_id (also inside "data"). If the call looked
 *     successful but none is found, the shipment is reported as UNCONFIRMED (it may exist at Shadowfax) and nothing is booked a second time.
 *  8. Price answer: looked for under total_charge(s), total_amount, charges, rate, price, freight (also inside "data"). Days under tat, eta_days,
 *     delivery_days. "serviceable" / "is_serviceable" if present, otherwise a price means yes.
 *  9. Tracking updates (webhook): sent to /api/webhooks/shadowfax with the shared secret in Authorization (or ?key=). The order is found by our
 *     order number (client_order_id / order_id / reference_number) or the tracking number; the status is read from status / order_status /
 *     current_status. Words understood are listed in mapStatus below.
 * 10. Pickup: our own address is sent from SHADOWFAX_PICKUP_NAME, _PHONE, _ADDRESS, _CITY, _STATE, _PINCODE (pincode falls back to DELHIVERY_PICKUP_PINCODE).
 * 11. The public tracking link in model.ts (tracker.shadowfax.in) is a guess.
 */
const env = (k: string) => (process.env[k] ?? "").trim();
const base = () => env("SHADOWFAX_BASE_URL").replace(/\/$/, "");
const PATH = { quote: () => env("SHADOWFAX_QUOTE_PATH") || "/api/v1/rate-calculator", create: () => env("SHADOWFAX_CREATE_PATH") || "/api/v1/orders", cancel: () => env("SHADOWFAX_CANCEL_PATH") || "/api/v1/orders/cancel" };
const originPin = () => env("SHADOWFAX_PICKUP_PINCODE") || env("DELHIVERY_PICKUP_PINCODE");
const codOn = () => env("SHADOWFAX_COD") === "1";
const headers = () => ({ authorization: `${env("SHADOWFAX_AUTH_SCHEME") || "Token"} ${env("SHADOWFAX_TOKEN")}`, accept: "application/json", "content-type": "application/json" });
const weight = (g: number) => (env("SHADOWFAX_WEIGHT_UNIT").toLowerCase() === "kg" ? g / 1000 : g);

export const shadowfaxConfigured = () => !!(env("SHADOWFAX_TOKEN") && env("SHADOWFAX_BASE_URL") && env("SHADOWFAX_PICKUP_NAME"));

/** First value found under any of these names, looking at the top level and then one or two levels inside "data". */
function find(j: any, keys: string[], depth = 0): unknown {
  if (!j || typeof j !== "object") return undefined;
  for (const k of keys) if (j[k] !== undefined && j[k] !== null && j[k] !== "") return j[k];
  if (depth < 2) for (const v of [j.data, j.result, j.response, Array.isArray(j) ? j[0] : undefined]) { const r = find(v, keys, depth + 1); if (r !== undefined) return r; }
  return undefined;
}
const num = (v: unknown) => { const n = typeof v === "object" ? NaN : Number(v); return Number.isFinite(n) ? n : undefined; };
/** HTTP 200 with a failure inside is still a failure. */
export const refused = (j: any): boolean => !!j && typeof j === "object" && (/^fail/i.test(String(j.message ?? "")) || j.success === false || j.status === false || /^fail/i.test(String(j.status ?? "")));
const why = (j: any) => { const v = find(j, ["error", "errors", "reason", "message"]); return (typeof v === "string" ? v : "no detail").slice(0, 200); };

async function call(path: string, body: unknown, ms: number): Promise<{ res: Response; j: any }> {
  const res = await fetchT(`${base()}${path}`, { method: "POST", headers: headers(), body: JSON.stringify(body) }, ms, "Shadowfax");
  return { res, j: await res.json().catch(() => ({})) };
}

export async function quote(o: OrderView, a: Address): Promise<Quote> {
  const bad: Quote = { courier: "shadowfax", ok: false, serviceable: false };
  try {
    const cod = o.method === "cod";
    if (cod && !codOn()) return { ...bad, ok: true, note: "Cash on delivery not confirmed with Shadowfax" };
    if (!/^\d{6}$/.test(originPin())) return { ...bad, note: "Add your studio pincode to get a Shadowfax price" };
    const grams = await parcelGrams(o).catch(() => 500);
    const { res, j } = await call(PATH.quote(), { pickup_pincode: originPin(), drop_pincode: a.pincode, weight: weight(grams), payment_mode: cod ? "COD" : "Prepaid", cod_amount: cod ? o.totalPaise / 100 : 0, order_value: o.totalPaise / 100 }, 8_000);
    if (!res.ok || refused(j)) return { ...bad, note: `Shadowfax said no: ${why(j)}` };
    const flag = find(j, ["serviceable", "is_serviceable"]);
    const rupees = num(find(j, ["total_charge", "total_charges", "total_amount", "charges", "rate", "price", "freight"]));
    const days = num(find(j, ["tat", "eta_days", "delivery_days", "estimated_delivery_days"]));
    if (flag === false || flag === "false" || flag === "N" || flag === 0) return { ...bad, ok: true, note: "Shadowfax does not deliver to this pincode" };
    if (rupees === undefined) return { ...bad, serviceable: true, note: "Shadowfax did not give a price" };
    return { courier: "shadowfax", ok: true, serviceable: true, costPaise: Math.round(rupees * 100), ...(days ? { etaDays: Math.round(days) } : {}) };
  } catch (e) { return { ...bad, note: e instanceof ExternalError ? e.message : "Shadowfax did not answer" }; }
}

export async function create(o: OrderView, a: Address): Promise<{ awb: string }> {
  const cod = o.method === "cod";
  if (cod && !codOn()) throw new ExternalError("Cash on delivery is not confirmed with Shadowfax. Choose Delhivery for this order.", "definite");
  const grams = await parcelGrams(o), qty = o.lines.reduce((n, l) => n + l.qty, 0);
  const { res, j } = await call(PATH.create(), {
    client_order_id: o.id, order_value: o.totalPaise / 100, payment_mode: cod ? "COD" : "Prepaid", cod_amount: cod ? o.totalPaise / 100 : 0, weight: weight(grams), quantity: qty,
    products_desc: o.lines.map((l) => `${l.name} x${l.qty}`).join(", ").slice(0, 200),
    pickup_details: { name: env("SHADOWFAX_PICKUP_NAME"), contact_number: env("SHADOWFAX_PICKUP_PHONE"), address: env("SHADOWFAX_PICKUP_ADDRESS"), city: env("SHADOWFAX_PICKUP_CITY"), state: env("SHADOWFAX_PICKUP_STATE"), pincode: originPin() },
    drop_details: { name: a.name, contact_number: a.phone, address_line_1: a.line1, address_line_2: a.line2, city: a.city, state: a.state, pincode: a.pincode },
  }, 20_000);
  if (res.status >= 500) throw new ExternalError(`shadowfax ${res.status}: ${why(j)}`.slice(0, 300), "unknown");
  if (!res.ok || refused(j)) throw new ExternalError(`shadowfax ${res.status}: ${why(j)}`.slice(0, 300), "definite");
  const awb = find(j, ["awb_number", "awb", "waybill", "tracking_id"]);
  if (awb) return { awb: String(awb) };
  throw new ExternalError("shadowfax answered without a tracking number", "unknown"); // looked fine but unreadable: it may exist, so do not book again
}

export async function cancel(awb: string): Promise<void> {
  const { res, j } = await call(PATH.cancel(), { awb_number: awb }, 15_000);
  if (!res.ok || refused(j)) throw new ExternalError(`shadowfax cancel ${res.status}: ${why(j)}`.slice(0, 200), "definite");
}

// Shared-secret check, same idea as Delhivery's: Authorization header (Token/Bearer prefix allowed) or ?key= on the URL. Constant time.
const same = (a: string, b: string) => { if (a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0; };
export function webhookAuthOk(header: string | null, key: string | null = null): boolean {
  // The key in the URL ends up in logs, so it only works if WEBHOOK_URL_KEY=1 is set (for a courier that cannot send a header).
  if (process.env.WEBHOOK_URL_KEY !== "1") key = null;
  const want = env("SHADOWFAX_WEBHOOK_AUTH"), got = (header ?? key ?? "").replace(/^(Token|Bearer)\s+/i, "");
  return !!want && !!got && same(got, want);
}

/** Shadowfax status word -> our order status. Pickup pending and unknown words are ignored (null). */
export function mapStatus(status: string): "shipped" | "delivered" | null {
  const s = status.trim().toLowerCase().replace(/[\s-]+/g, "_");
  if (!s || /rto|return|undeliver|not_deliver/.test(s)) return null;
  if (/^(delivered|delivery_completed|completed)$/.test(s)) return "delivered";
  if (/^(picked_up|pickedup|picked|in_transit|intransit|shipped|dispatched|out_for_delivery|reached_(at_)?(hub|destination)|at_hub|handed_over)$/.test(s)) return "shipped";
  return null;
}
/** Delivery problems, in the same shape as Delhivery's classifier: failed attempts (NDR) and parcels coming back (RTO). */
export function classifyStatus(status: string, reason = ""): { kind: "ndr" | "rto_initiated" | "rto_delivered"; reason: string } | null {
  const s = status.trim().toLowerCase().replace(/[\s-]+/g, "_");
  if (/rto.*(delivered|received)|returned_to_(origin|seller)|^rto_complete/.test(s)) return { kind: "rto_delivered", reason };
  if (/rto|return/.test(s)) return { kind: "rto_initiated", reason };
  if (/undeliver|not_deliver|ndr|delivery_failed|attempt_failed/.test(s)) return { kind: "ndr", reason };
  return null;
}

export const shadowfax = { id: "shadowfax" as const, configured: shadowfaxConfigured, quote, create, cancel, webhookAuthOk, mapStatus };
