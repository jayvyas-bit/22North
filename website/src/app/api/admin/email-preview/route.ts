import { requireAdmin } from "../../../../server/admin";
import { site } from "../../../../server/email";
import * as T from "../../../../server/email-templates";
import { refillRequest, winbackRequest } from "../../../../server/email-auto";

export const dynamic = "force-dynamic";
const sample: T.TOrder = { id: "22N-7F3A9C21", method: "online", email: "customer@example.com", name: "Asha Mehta", city: "Thane", pincode: "400601", trackingRef: "SF1234567890", subtotalPaise: 189000, shippingPaise: 0, codFeePaise: 0, totalPaise: 189000, lines: [{ name: "Stone Candle", option: "Sandalwood", qty: 1, unitPaise: 95000 }, { name: "Temple Dhoop", option: "Oud", qty: 1, unitPaise: 54000 }, { name: "Morning Sandal", option: "", qty: 2, unitPaise: 45000 }] };
const all: Record<string, () => string> = {
  "order-confirmation": () => T.orderConfirmation(site(), sample).html,
  "order-confirmation-cod": () => T.orderConfirmation(site(), { ...sample, method: "cod", shippingPaise: 6900, codFeePaise: 4000, totalPaise: 195900 }).html,
  "order-shipped": () => T.orderShipped(site(), sample).html,
  "order-delivered": () => T.orderDelivered(site(), sample).html,
  "order-cancelled": () => T.orderCancelled(site(), sample).html,
  "order-refunded": () => T.orderRefunded(site(), sample).html,
  "order-out-for-delivery": () => T.orderOutForDelivery(site(), sample).html,
  "delivery-problem": () => T.deliveryProblem(site(), sample, "Customer not available").html,
  "back-in-stock": () => T.backInStock(site(), { name: "Stone Candle", slug: "stone-candle", tagline: "Poured by hand into stone, for the hour when the day lets go." }).html,
  "cart-reminder": () => T.cartReminder(site(), { lines: [{ name: "Stone Candle", qty: 1, option: "Rose, 150 g", unitPaise: 95000 }, { name: "Stone Candle", qty: 1, option: "Sandal, 150 g", unitPaise: 95000 }, { name: "Temple Dhoop", qty: 2, unitPaise: 54000 }], freeAtPaise: 300000, earnPaise: 29600 }, "#").html,
  "refill-candle": () => refillRequest(site(), { name: "Asha Mehta", lines: [{ name: "Stone Candle", qty: 1, option: "Sandalwood, 150 g" }], days: 26, kind: "candle" }, "#").html,
  "refill-incense": () => refillRequest(site(), { name: "Asha Mehta", lines: [{ name: "Morning Sandal", qty: 2 }], days: 21, kind: "incense" }, "#").html,
  "winback": () => winbackRequest(site(), { name: "Asha Mehta", lines: [{ name: "Stone Candle", qty: 1, option: "Sandalwood, 150 g" }], days: 65 }, "#").html,
  "owner-alert": () => T.ownerAlert(site(), sample).html,
  "welcome": () => T.welcome(site(), "Asha").html,
  ...Object.fromEntries(Object.entries(T.authTemplates).map(([k, v]) => [`auth-${k}`, () => v.build(site())])),
};
// Owner-only. GET ?t=name&token=<admin access token> shows one email; no t lists them.
export async function GET(req: Request) {
  const u = new URL(req.url);
  const h = new Headers(req.headers); if (!h.get("authorization") && u.searchParams.get("token")) h.set("authorization", "Bearer " + u.searchParams.get("token"));
  if (!(await requireAdmin(new Request(req.url, { headers: h }), "settings.manage"))) return new Response("forbidden", { status: 403 });
  const t = u.searchParams.get("t");
  if (t && all[t]) return new Response(all[t](), { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" } });
  return Response.json({ templates: Object.keys(all) });
}
