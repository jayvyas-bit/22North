import { shippingRatePaise } from "../../../server/zones";

export const dynamic = "force-dynamic";

// Display helper for the checkout: the delivery charge for a pincode. The checkout API recalculates it and is the only authority.
export async function GET(req: Request) {
  const pincode = new URL(req.url).searchParams.get("pincode") ?? "";
  if (!/^[1-9]\d{5}$/.test(pincode)) return Response.json({ error: "invalid" }, { status: 422 });
  return Response.json({ shippingPaise: shippingRatePaise(pincode) }, { headers: { "cache-control": "no-store" } });
}
