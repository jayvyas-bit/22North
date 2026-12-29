import "server-only";
import { quoteAll, type Quote } from "./couriers";
import { parcelGrams } from "./delhivery";
import type { OrderView } from "./orders";

// The delivery charge a customer sees is the cheapest courier that can deliver to their pincode, at the courier's own price
// (freight, surcharges and GST) rounded up to the next rupee. The cash-on-delivery fee is a separate line, so the courier is
// asked for a prepaid price here. Any problem (no answer, no price, an odd number) returns null and the zone price is used,
// so checkout never breaks because a courier is slow. Set LIVE_SHIPPING=0 to switch this off.
const WAIT_MS = 4_000, MAX_PAISE = 2_000 * 100;

export const liveShippingOn = () => process.env.LIVE_SHIPPING !== "0";

/** The cheapest usable quote, rounded up to a whole rupee in paise; null when there is none. */
export function cheapestPaise(quotes: Quote[]): number | null {
  return cheapest(quotes)?.paise ?? null;
}

/** Same pick, with who it is and how long it takes, so the checkout can say where the number came from. */
export function cheapest(quotes: Quote[]): { paise: number; courier: Quote["courier"]; etaDays?: number } | null {
  const best = quotes.filter((q) => q.ok && q.serviceable && typeof q.costPaise === "number" && q.costPaise > 0).sort((a, b) => a.costPaise! - b.costPaise!)[0];
  if (!best) return null;
  const up = Math.ceil(best.costPaise! / 100) * 100;
  return up > MAX_PAISE ? null : { paise: up, courier: best.courier, ...(best.etaDays ? { etaDays: best.etaDays } : {}) };
}

export type LiveShipping = { paise: number; courier: Quote["courier"]; etaDays?: number; grams: number };
export async function liveShippingPaise(lines: { productId: string; qty: number }[], pincode: string | undefined): Promise<number | null> {
  return (await liveShipping(lines, pincode))?.paise ?? null;
}

export async function liveShipping(lines: { productId: string; qty: number }[], pincode: string | undefined): Promise<LiveShipping | null> {
  if (!liveShippingOn() || !pincode || !/^[1-9]\d{5}$/.test(pincode)) return null;
  try {
    // The weight decides the price, so it goes in the id: quoteAll keeps a minute of answers per (id, pincode).
    const probe = { id: "22N-00000000", status: "placed", method: "online", email: "", totalPaise: 0, subtotalPaise: 0, shippingPaise: 0, codFeePaise: 0, trackingRef: null, createdAt: "", lines: lines.map((l) => ({ productId: l.productId, name: "", option: "", qty: l.qty, unitPaise: 0 })) } as OrderView;
    const grams = await parcelGrams(probe);
    const o = { ...probe, id: `live-${grams}` } as OrderView;
    const a = { name: "Customer", phone: "9999999999", line1: "-", line2: "", city: "-", state: "-", pincode };
    const timeout = new Promise<null>((r) => setTimeout(() => r(null), WAIT_MS));
    const quotes = await Promise.race([quoteAll(o, a), timeout]);
    const c = quotes ? cheapest(quotes) : null;
    return c ? { ...c, grams } : null;
  } catch { return null; }
}
