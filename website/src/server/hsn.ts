import "server-only";
// HSN (goods) and SAC (services) codes printed on invoices. Best-effort defaults: have your accountant confirm them.
// Override per product with HSN_OVERRIDES='{"stone candle":"3406"}' (lowercase product name, or a word in it).
export const SHIPPING_SAC = "996812";
export function hsnFor(name: string): string {
  const n = name.toLowerCase();
  try { const o = JSON.parse(process.env.HSN_OVERRIDES ?? "{}") as Record<string, string>; for (const [k, v] of Object.entries(o)) if (n.includes(k.toLowerCase())) return v; } catch { /* ignore bad JSON */ }
  if (/candle/.test(n)) return "3406";
  if (/dhoop|incense|agarbatti|sandal|cone|resin|oud/.test(n)) return "3307";
  return "6913"; // ceramic / terracotta decor
}
