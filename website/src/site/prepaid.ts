// The "pay online and save" discount. One function, used by the server when it prices an order and by the checkout page when it shows
// the saving, so the two can never disagree. Integer paise in and out. No imports: safe in the browser and on the server.
export type PrepaidRule = { prepaidKind: "off" | "flat" | "percent"; prepaidValue: number; prepaidCapRupees: number };

/** Saving for an online payment. `basePaise` is the goods after any other discount, without delivery. Never more than the goods cost. */
export function prepaidDiscountPaise(rule: PrepaidRule, basePaise: number): number {
  const base = Math.max(0, Math.round(basePaise)), v = Math.max(0, Math.round(rule.prepaidValue || 0));
  if (rule.prepaidKind === "off" || v === 0 || base === 0) return 0;
  let d = rule.prepaidKind === "flat" ? v * 100 : Math.floor((base * Math.min(v, 100)) / 100);
  if (rule.prepaidKind === "percent" && rule.prepaidCapRupees > 0) d = Math.min(d, rule.prepaidCapRupees * 100);
  return Math.min(d, base);
}
