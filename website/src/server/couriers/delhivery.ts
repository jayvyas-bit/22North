import "server-only";
import type { OrderView } from "../orders";
import { ExternalError, fetchT } from "../http";
import { cancelShipment, createShipment, delhiveryAuth, delhiveryBase, delhiveryConfigured, mapStatus, parcelGrams, webhookAuthOk, type Address } from "../delhivery";
import type { Quote } from "./model";

// Delhivery as a "courier": the existing booking code (../delhivery.ts), plus a price and delivery check.
// Price: GET /api/kinko/v1/invoice/charges/.json?md=S&ss=Delivered&d_pin&o_pin&cgm(grams)&pt=Pre-paid|COD&cod(rupees)  -> list or object with total_amount (rupees)
// Pincode check: GET /c/api/pin-codes/json/?filter_codes=<pin> -> delivery_codes[0].postal_code { pre_paid: "Y"|"N", cash: "Y"|"N" }
// Days: GET /api/dc/expected_tat?origin_pin&destination_pin&mot=S -> data.tat (days). Optional: if it fails we just show no days.
// These come from Delhivery's partner documentation as we know it; the owner's Delhivery contact can confirm. A wrong answer only means "no price shown": shipping still works.
const originPin = () => (process.env.DELHIVERY_PICKUP_PINCODE ?? "").trim();
const get = async (path: string) => {
  const res = await fetchT(`${delhiveryBase()}${path}`, { headers: delhiveryAuth() }, 8_000, "Delhivery");
  if (!res.ok) throw new ExternalError(`delhivery ${res.status}`, "definite");
  return (await res.json().catch(() => null)) as any;
};
const num = (v: unknown) => { const n = Number(v); return Number.isFinite(n) ? n : undefined; };


/** Delhivery's charge row -> freight, COD fee, other surcharges and GST, in paise. Null if the row has no usable numbers. */
function breakdown(row: any, total: number): { label: string; paise: number }[] | null {
  const dl = num(row?.charge_DL), cod = num(row?.charge_COD) ?? 0, gross = num(row?.gross_amount);
  if (dl === undefined || gross === undefined) return null;
  const p = (r: number) => Math.round(r * 100);
  const out = [{ label: "Freight", paise: p(dl) }, ...(cod ? [{ label: "Cash on delivery fee", paise: p(cod) }] : [])];
  const other = p(gross) - p(dl) - p(cod), tax = p(total) - p(gross);
  if (other > 0) out.push({ label: "Fuel and other surcharges", paise: other });
  if (tax > 0) out.push({ label: "GST", paise: tax });
  return out;
}

export async function quote(o: OrderView, a: Address): Promise<Quote> {
  const base: Quote = { courier: "delhivery", ok: false, serviceable: false };
  try {
    const o_pin = originPin(), d_pin = a.pincode.trim();
    if (!/^\d{6}$/.test(o_pin)) return { ...base, note: "Add your studio pincode (DELHIVERY_PICKUP_PINCODE) to get a price" };
    const cod = o.method === "cod";
    const pin = await get(`/c/api/pin-codes/json/?filter_codes=${encodeURIComponent(d_pin)}`);
    const pc = pin?.delivery_codes?.[0]?.postal_code;
    if (!pc) return { ...base, ok: true, note: "Delhivery does not deliver to this pincode" };
    if ((cod ? pc.cash : pc.pre_paid) === "N") return { ...base, ok: true, note: cod ? "Delhivery does not take cash on delivery here" : "Delhivery does not deliver prepaid orders here" };
    const grams = await parcelGrams(o).catch(() => 500);
    const q = new URLSearchParams({ md: "S", ss: "Delivered", d_pin, o_pin, cgm: String(grams), pt: cod ? "COD" : "Pre-paid", cod: cod ? String(o.totalPaise / 100) : "0" });
    const [rate, tat] = await Promise.all([get(`/api/kinko/v1/invoice/charges/.json?${q}`), get(`/api/dc/expected_tat?origin_pin=${o_pin}&destination_pin=${d_pin}&mot=S`).catch(() => null)]);
    const row = Array.isArray(rate) ? rate[0] : rate;
    const rupees = num(row?.total_amount) ?? num(row?.gross_amount);
    const days = num(tat?.data?.tat);
    if (rupees === undefined) return { ...base, serviceable: true, ok: false, note: "Delhivery did not give a price" };
    const lines = breakdown(row, rupees);
    return { courier: "delhivery", ok: true, serviceable: true, costPaise: Math.round(rupees * 100), ...(days ? { etaDays: days } : {}), ...(lines ? { lines } : {}) };
  } catch (e) { return { ...base, note: e instanceof ExternalError ? e.message : "Delhivery did not answer" }; }
}

export const delhivery = {
  id: "delhivery" as const,
  configured: delhiveryConfigured,
  quote,
  create: (o: OrderView, a: Address) => createShipment(o, a),
  cancel: (awb: string) => cancelShipment(awb),
  webhookAuthOk,
  mapStatus,
};
