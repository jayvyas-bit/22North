import "server-only";
import { timingSafeEqual } from "node:crypto";

/** True when the request carries `Authorization: Bearer <CRON_SECRET>`. Compared in constant time. */
export function cronAuthorized(req: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const got = Buffer.from(req.headers.get("authorization") ?? ""), want = Buffer.from(`Bearer ${secret}`);
  return got.length === want.length && timingSafeEqual(got, want);
}

/** The daily job's check, pure so it can be tested. A secret must match; with no secret set it is always refused (it sends customer emails, so no environment gets a free pass). */
export function dailyAuthorized(authorization: string | null, secret: string | undefined, env: string | undefined): boolean {
  if (!secret) return false;
  const got = Buffer.from(authorization ?? ""), want = Buffer.from(`Bearer ${secret}`);
  return got.length === want.length && timingSafeEqual(got, want);
}
