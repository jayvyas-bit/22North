import { shippingRatePaise } from "../../../server/zones";
import { allow, tooMany } from "../../../server/ratelimit";
import { getSettings } from "../../../server/settings";
import { liveShipping } from "../../../server/live-shipping";
import { priceCart } from "../../../server/pricing";

export const dynamic = "force-dynamic";

// Display helper for the checkout: the delivery charge for a pincode. The checkout API recalculates it and is the only authority.
export async function GET(req: Request) {
  if (!(await allow(req, "shipping", 120, 60))) return tooMany();
  const pincode = new URL(req.url).searchParams.get("pincode") ?? "";
  if (!/^[1-9]\d{5}$/.test(pincode)) return Response.json({ error: "invalid" }, { status: 422 });
  // With the bag (items=key:qty,key:qty) the charge is the cheapest courier's live price for that parcel; without it, or if no courier answers, the zone price.
  const items = (new URL(req.url).searchParams.get("items") ?? "").split(",").filter(Boolean).slice(0, 30).map((x) => { const [key, q] = x.split(":"); return { key, qty: Number(q) }; }).filter((i) => /^p\d+-\d+-0$/.test(i.key) && Number.isInteger(i.qty) && i.qty > 0 && i.qty < 100);
  const priced = items.length ? await priceCart(items, "online", pincode) : null;
  const shippingPaise = priced && !("error" in priced) ? priced.shippingPaise : shippingRatePaise(pincode, (await getSettings()).zoneRupees);
  // Where the number came from: the courier's live price (named, with days and parcel weight) or the standard rate for the area.
  const live = priced && !("error" in priced) && shippingPaise > 0 ? await liveShipping(priced.lines, pincode) : null;
  const how = live && live.paise === shippingPaise ? { source: "courier", courier: live.courier, etaDays: live.etaDays ?? null, grams: live.grams } : { source: "zone" };
  return Response.json({ shippingPaise, ...how }, { headers: { "cache-control": "no-store" } });
}
