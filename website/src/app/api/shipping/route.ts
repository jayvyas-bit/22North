import { shippingRatePaise } from "../../../server/zones";
import { allow, tooMany } from "../../../server/ratelimit";
import { getSettings } from "../../../server/settings";

export const dynamic = "force-dynamic";

// Display helper for the checkout: the delivery charge for a pincode. The checkout API recalculates it and is the only authority.
export async function GET(req: Request) {
  if (!(await allow(req, "shipping", 120, 60))) return tooMany();
  const pincode = new URL(req.url).searchParams.get("pincode") ?? "";
  if (!/^[1-9]\d{5}$/.test(pincode)) return Response.json({ error: "invalid" }, { status: 422 });
  return Response.json({ shippingPaise: shippingRatePaise(pincode, (await getSettings()).zoneRupees) }, { headers: { "cache-control": "no-store" } });
}
