import "server-only";
import type { OrderView } from "../orders";
import type { Address } from "../delhivery";
import { delhivery } from "./delhivery";
import { shadowfax } from "./shadowfax";
import { courierOf, pickCourier, rankQuotes, COURIER_NAME, type Courier, type Quote } from "./model";

export * from "./model";
export const adapters = { delhivery, shadowfax } as const;
export const courierAdapter = (c: Courier) => adapters[c];
/** Couriers whose keys are set on the server. With Shadowfax absent this is just ["delhivery"] (or empty), and nothing about comparing is shown. */
export const configuredCouriers = (): Courier[] => (["delhivery", "shadowfax"] as const).filter((c) => adapters[c].configured());
export const adapterForOrder = (o: { courier?: string | null }) => adapters[courierOf(o)];

// Prices are asked live and kept in memory for a minute so opening and closing a sheet does not hammer the couriers. Never saved.
const TTL = 60_000;
const cache = new Map<string, { at: number; quotes: Quote[] }>();
export const clearQuoteCache = () => cache.clear();

/** Both prices for an order, cheapest flagged. Never throws: a courier that fails comes back as ok:false with a plain note. Only asks couriers that are set up. */
export async function quoteAll(o: OrderView, a: Address, now = Date.now()): Promise<Quote[]> {
  const list = configuredCouriers();
  const key = `${o.id}|${a.pincode}|${o.method}|${o.totalPaise}|${o.lines.map((l) => l.qty).join(",")}|${list.join(",")}`;
  const hit = cache.get(key);
  if (hit && now - hit.at < TTL) return hit.quotes;
  const quotes = rankQuotes(await Promise.all(list.map((c) => adapters[c].quote(o, a).catch((): Quote => ({ courier: c, ok: false, serviceable: false, note: `Could not get a price from ${COURIER_NAME[c]}` })))));
  if (cache.size > 200) cache.clear();
  cache.set(key, { at: now, quotes });
  return quotes;
}

/** The courier to book: the one asked for, else the cheapest that can deliver, else Delhivery. Quotes are only fetched when no one chose. */
export async function chooseCourier(o: OrderView, a: Address, asked?: Courier | null): Promise<Courier | null> {
  const list = configuredCouriers();
  if (asked || list.length < 2) return pickCourier([], list, asked ?? null);
  return pickCourier(await quoteAll(o, a), list, null);
}
