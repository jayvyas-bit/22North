// Pure rules for cash-on-delivery risk and courier status mapping. No database here, so it can be unit tested.
export type CodRules = {
  blockPhones: string[]; blockEmails: string[]; blockPincodes: string[]; // blocked for COD only; they can still pay online
  autoBlockOn: boolean; autoBlockAfter: number; // switch COD off after this many failed COD deliveries (RTO) from the same phone or email
  maxRupees: number; // 0 = no cap
};
export const DEFAULT_RULES: CodRules = { blockPhones: [], blockEmails: [], blockPincodes: [], autoBlockOn: false, autoBlockAfter: 2, maxRupees: 0 };

export const normPhone = (p: string) => p.replace(/\D/g, "").slice(-10);
export const normEmail = (e: string) => e.trim().toLowerCase();
export const normPin = (p: string) => p.replace(/\D/g, "").slice(0, 6);

/** Cleans anything read from storage or typed by the admin into valid rules. */
export function cleanRules(x: unknown): CodRules {
  const r: any = x && typeof x === "object" ? x : {};
  const list = (v: unknown, f: (s: string) => string, ok: (s: string) => boolean) =>
    [...new Set((Array.isArray(v) ? v : []).map((s) => f(String(s))).filter(ok))].slice(0, 2000);
  const n = (v: unknown, lo: number, hi: number, d: number) => { const k = Math.floor(Number(v)); return Number.isFinite(k) ? Math.min(hi, Math.max(lo, k)) : d; };
  return {
    blockPhones: list(r.blockPhones, normPhone, (s) => /^[6-9]\d{9}$/.test(s)),
    blockEmails: list(r.blockEmails, normEmail, (s) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s)),
    blockPincodes: list(r.blockPincodes, normPin, (s) => /^[1-9]\d{5}$/.test(s)),
    autoBlockOn: r.autoBlockOn === true,
    autoBlockAfter: n(r.autoBlockAfter, 1, 20, DEFAULT_RULES.autoBlockAfter),
    maxRupees: n(r.maxRupees, 0, 1_000_000, 0),
  };
}

export type CodReason = "blocked_customer" | "blocked_pincode" | "too_many_returns" | "over_cap" | "first_order_cap" | "busy";
/** Decides if a COD order is allowed. `rtoCount` = failed COD deliveries already on record for this phone or email. Order total in paise. */
export function codDecision(rules: CodRules, o: { phone: string; email: string; pincode: string; totalPaise: number; rtoCount: number }): { ok: true } | { ok: false; reason: CodReason } {
  if (rules.blockPhones.includes(normPhone(o.phone)) || rules.blockEmails.includes(normEmail(o.email))) return { ok: false, reason: "blocked_customer" };
  if (rules.blockPincodes.includes(normPin(o.pincode))) return { ok: false, reason: "blocked_pincode" };
  if (rules.autoBlockOn && o.rtoCount >= rules.autoBlockAfter) return { ok: false, reason: "too_many_returns" };
  if (rules.maxRupees > 0 && o.totalPaise > rules.maxRupees * 100) return { ok: false, reason: "over_cap" };
  return { ok: true };
}

export type CourierKind = "ndr" | "rto_initiated" | "rto_delivered";
/** Maps a Delhivery scan (StatusType, Status, Instructions) to a delivery problem, or null for a normal scan. */
export function classifyCourier(statusType: string, status: string, instructions = ""): { kind: CourierKind; reason: string } | null {
  const t = statusType.trim().toUpperCase(), s = status.trim().toLowerCase(), ins = instructions.trim();
  if ((t === "DL" && s === "rto") || (t === "RT" && s === "delivered") || /rto.*(delivered|received)/i.test(s)) return { kind: "rto_delivered", reason: ins };
  if (t === "RT" || s.includes("rto") || s.includes("return")) return { kind: "rto_initiated", reason: ins };
  if (t === "UD" && (s === "pending" || s.includes("undelivered") || s.includes("not delivered") || /unavailable|refus|not reachable|incomplete|wrong address|not attempted|undelivered|reschedul|attempt/i.test(ins))) return { kind: "ndr", reason: ins };
  return null;
}

/** Emergency brake: more cash-on-delivery orders in one hour than a small shop could ever get means someone is flooding the form. Online payment keeps working. */
export const COD_PER_HOUR_LIMIT = 30;
export const codFlood = (lastHour: number): boolean => lastHour >= COD_PER_HOUR_LIMIT;
/** Cap on cash on delivery for a customer who has never had an order delivered. Goods after discounts, in paise. capRupees 0 = off. */
export const firstOrderCapHit = (capRupees: number, hasDelivered: boolean, goodsPaise: number): boolean => capRupees > 0 && !hasDelivered && goodsPaise > capRupees * 100;
