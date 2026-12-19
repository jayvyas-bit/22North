import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";

// Phone verification for pay-on-delivery orders. Stateless: the 6-digit code is an HMAC of the phone number and a 10-minute window,
// so nothing is stored. Sending uses MSG91 (set MSG91_AUTHKEY and MSG91_OTP_TEMPLATE_ID, a DLT-approved template with a ##OTP## variable).
// With these unset, verification is switched off and COD works as before.
const secret = () => process.env.OTP_SECRET ?? "";
export const otpConfigured = () => !!(secret() && process.env.MSG91_AUTHKEY && process.env.MSG91_OTP_TEMPLATE_ID);
const mac = (s: string) => createHmac("sha256", secret()).update(s).digest("hex");
const WIN = 600_000;
const code = (phone: string, w: number) => String(parseInt(mac(`otp:${phone}:${w}`).slice(0, 8), 16) % 1_000_000).padStart(6, "0");
const eq = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

export async function sendCode(phone: string): Promise<boolean> {
  const otp = code(phone, Math.floor(Date.now() / WIN));
  const u = new URL("https://control.msg91.com/api/v5/otp");
  u.search = new URLSearchParams({ template_id: process.env.MSG91_OTP_TEMPLATE_ID!, mobile: "91" + phone, otp, otp_expiry: "10" }).toString();
  const r = await fetch(u, { method: "POST", headers: { authkey: process.env.MSG91_AUTHKEY!, "content-type": "application/json" }, body: "{}" });
  const j: any = await r.json().catch(() => ({}));
  if (!r.ok || j?.type === "error") { console.error("otp send failed:", r.status, j?.message); return false; }
  return true;
}
/** Returns a token proving this phone was verified, valid for 30 minutes, or null for a wrong code. */
export function verifyCode(phone: string, entered: string): string | null {
  const w = Math.floor(Date.now() / WIN);
  if (!/^\d{6}$/.test(entered) || !(eq(entered, code(phone, w)) || eq(entered, code(phone, w - 1)))) return null;
  const exp = Date.now() + 30 * 60_000;
  return `${exp}.${mac(`ok:${phone}:${exp}`)}`;
}
export function checkToken(phone: string, token: string | undefined): boolean {
  if (!token) return false;
  const [exp, sig] = token.split(".");
  return !!sig && Number(exp) > Date.now() && eq(sig, mac(`ok:${phone}:${exp}`));
}
