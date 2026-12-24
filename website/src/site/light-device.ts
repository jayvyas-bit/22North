/* Phones that should not download the big films: Data Saver on, a 2G/3G link, under 4 GB of memory, or reduced motion.
   They get the still photo instead. Runs in the browser only; call it from an effect. */
export function lightDevice(): boolean {
  if (typeof navigator === "undefined") return false;
  const n = navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string }; deviceMemory?: number };
  const c = n.connection;
  if (c?.saveData) return true;
  if (c?.effectiveType && /^(slow-2g|2g|3g)$/.test(c.effectiveType)) return true;
  if (n.deviceMemory !== undefined && n.deviceMemory < 4) return true;
  return matchMedia("(prefers-reduced-motion: reduce)").matches;
}
