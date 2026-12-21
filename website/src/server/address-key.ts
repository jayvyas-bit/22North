/** A stable key for "the same delivery address", so the per-address COD limit cannot be dodged by changing case, spaces or punctuation. */
export function addressKey(line1: string, pincode: string): string {
  const norm = line1.toLowerCase().replace(/[^a-z0-9]/g, "").replace(/(house|flat|floor|no|door|apartment|apt|road|rd|street|st|near|opp)/g, "");
  return `${norm.slice(0, 18)}|${pincode.replace(/\D/g, "")}`;
}
