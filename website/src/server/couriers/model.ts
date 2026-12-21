// Courier rules with no server-only imports, so the admin screens and the tests can use them too.
export type Courier = "delhivery" | "shadowfax";
export const COURIERS: readonly Courier[] = ["delhivery", "shadowfax"];
export const COURIER_NAME: Record<Courier, string> = { delhivery: "Delhivery", shadowfax: "Shadowfax" };

/** An order with no courier saved was booked before Shadowfax existed, so it is Delhivery. */
export const courierOf = (o: { courier?: string | null }): Courier => (o.courier === "shadowfax" ? "shadowfax" : "delhivery");
export const courierName = (c: string | null | undefined): string => COURIER_NAME[c === "shadowfax" ? "shadowfax" : "delhivery"];
export const isCourier = (v: unknown): v is Courier => v === "delhivery" || v === "shadowfax";

/** One courier's answer for one order. Prices are integer paise. A failed lookup is ok:false, never an exception. */
export type Quote = { courier: Courier; ok: boolean; serviceable: boolean; costPaise?: number; etaDays?: number; note?: string; cheapest?: boolean; lines?: { label: string; paise: number }[] };
/** What a courier charges, line by line (integer paise), when it tells us. The lines add up to costPaise. */

/** Flags the cheapest courier that can deliver and has a price. Ties go to the first in the list (Delhivery). Unserviceable and failed quotes are never cheapest. */
export function rankQuotes(quotes: Quote[]): Quote[] {
  let best = -1;
  quotes.forEach((q, i) => { if (q.ok && q.serviceable && typeof q.costPaise === "number" && (best < 0 || q.costPaise < (quotes[best].costPaise as number))) best = i; });
  return quotes.map((q, i) => ({ ...q, cheapest: i === best }));
}

/** Which courier to book: the one asked for, else the cheapest that can deliver, else Delhivery, else whichever is set up. */
export function pickCourier(quotes: Quote[], configured: Courier[], asked?: Courier | null): Courier | null {
  if (asked) return configured.includes(asked) ? asked : null;
  const best = rankQuotes(quotes).find((q) => q.cheapest && configured.includes(q.courier));
  if (best) return best.courier;
  return configured.includes("delhivery") ? "delhivery" : configured[0] ?? null;
}

/** Public tracking page of each courier. The Shadowfax address is a guess (see shadowfax.ts); the customer page /track always works. */
export const trackUrl = (c: Courier, awb: string): string => c === "shadowfax" ? `https://tracker.shadowfax.in/#/track/${encodeURIComponent(awb)}` : `https://www.delhivery.com/track-v2/package/${encodeURIComponent(awb)}`;
