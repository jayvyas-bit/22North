import { createHmac, timingSafeEqual } from "node:crypto";

/** Verify a Svix-signed webhook (what Resend sends). The secret looks like "whsec_...". Rejects events older than 5 minutes. */
export function verifySvix(raw: string, h: { id: string | null; ts: string | null; sig: string | null }, secret: string, now = Date.now()): boolean {
  if (!secret || !h.id || !h.ts || !h.sig) return false;
  const t = Number(h.ts);
  if (!Number.isFinite(t) || Math.abs(now / 1000 - t) > 300) return false;
  const key = Buffer.from(secret.replace(/^whsec_/, ""), "base64");
  const want = createHmac("sha256", key).update(`${h.id}.${h.ts}.${raw}`).digest();
  return h.sig.split(" ").some((part) => {
    const [v, s] = part.split(",");
    if (v !== "v1" || !s) return false;
    const got = Buffer.from(s, "base64");
    return got.length === want.length && timingSafeEqual(got, want);
  });
}
