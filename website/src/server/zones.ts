import "server-only";

// Delivery zones follow Shadowfax's A to E. Their API does not return the zone, so we estimate it from the two pincodes.
// Prices are what the customer pays (courier rate plus GST, rounded up). Edit this one table to change them.
export type Zone = "A" | "B" | "C" | "D" | "E";
export const ZONE_PAISE: Record<Zone, number> = { A: 49_00, B: 69_00, C: 79_00, D: 79_00, E: 99_00 };

const METRO = ["110", "400", "560", "600", "700", "500", "411", "380"]; // Delhi, Mumbai, Bengaluru, Chennai, Kolkata, Hyderabad, Pune, Ahmedabad
const special = (p: string) => /^(1[89]|7[89]|744)/.test(p) || /^6825[5-9]/.test(p);
// First two digits name a postal circle, close to a state, which stands in for "within about 300 km".
const circle = (p: string) => p.slice(0, 2);

export const pickupPincode = () => (process.env.SHADOWFAX_PICKUP_PINCODE ?? "").trim();

export function zoneFor(drop: string, from = pickupPincode()): Zone {
  if (!/^[1-9]\d{5}$/.test(drop) || !/^[1-9]\d{5}$/.test(from)) return "D"; // unknown: the highest common rate
  if (special(drop) || special(from)) return "E";
  if (drop.slice(0, 3) === from.slice(0, 3)) return "A";
  if (METRO.includes(drop.slice(0, 3)) && METRO.includes(from.slice(0, 3))) return "C";
  if (circle(drop) === circle(from)) return "B";
  return "D";
}

export const shippingRatePaise = (drop: string | undefined) => ZONE_PAISE[zoneFor(drop ?? "")];
