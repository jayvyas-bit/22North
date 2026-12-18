import "server-only";

// Delivery zones follow Shadowfax's A to E. Their API does not return the zone, so we estimate it from the two pincodes.
// Prices are what the customer pays (courier rate plus GST, rounded up). Edit this one table to change them.
export type Zone = "A" | "B" | "C" | "D" | "E";
export const ZONE_PAISE: Record<Zone, number> = { A: 49_00, B: 69_00, C: 79_00, D: 79_00, E: 99_00 };

// A city and its satellite towns, by 3-digit prefix. Inside one group the zone is A; between two groups it is C (metro to metro).
const CITIES: string[][] = [["110", "121", "122", "201"], ["400", "401", "410", "421"], ["380", "381", "382"], ["560"], ["600"], ["700", "711"], ["500", "501"], ["411", "412"]]; // Delhi NCR, Mumbai, Ahmedabad, Bengaluru, Chennai, Kolkata, Hyderabad, Pune
const city = (p: string) => CITIES.findIndex((g) => g.includes(p.slice(0, 3)));
// Special regions: J&K and Ladakh, North-East, Andaman, Lakshadweep.
const special = (p: string) => /^(1[89]|7[89]|744)/.test(p) || /^6825[5-9]/.test(p);
// Pincode prefix ranges that make up one state (or close enough to count as "within about 300 km").
const STATES: [number, number][] = [[11, 11], [12, 13], [14, 16], [17, 17], [20, 28], [30, 34], [36, 39], [40, 44], [45, 48], [49, 49], [50, 53], [56, 59], [60, 64], [67, 69], [70, 74], [75, 77], [80, 85]];
const circle = (p: string) => { const n = Number(p.slice(0, 2)); const i = STATES.findIndex(([a, b]) => n >= a && n <= b); return i < 0 ? p.slice(0, 2) : String(i); };

export const pickupPincode = () => (process.env.SHADOWFAX_PICKUP_PINCODE ?? "").trim();

export function zoneFor(drop: string, from = pickupPincode()): Zone {
  if (!/^[1-9]\d{5}$/.test(drop) || !/^[1-9]\d{5}$/.test(from)) return "D"; // unknown: the highest common rate
  if (special(drop) || special(from)) return "E";
  if (drop.slice(0, 3) === from.slice(0, 3) || (city(drop) >= 0 && city(drop) === city(from))) return "A";
  if (city(drop) >= 0 && city(from) >= 0) return "C";
  if (circle(drop) === circle(from)) return "B";
  return "D";
}

export const shippingRatePaise = (drop: string | undefined) => ZONE_PAISE[zoneFor(drop ?? "")];
