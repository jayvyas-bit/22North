import { z } from "zod";
import { allow, tooMany } from "../../../../server/ratelimit";
import { otpConfigured, verifyCode } from "../../../../server/otp";

export const dynamic = "force-dynamic";
const H = { "cache-control": "no-store" };
const Body = z.object({ phone: z.string().trim().regex(/^[6-9]\d{9}$/), code: z.string().trim().max(6) }).strict();

export async function POST(req: Request) {
  if (!otpConfigured()) return Response.json({ error: "unavailable" }, { status: 503, headers: H });
  const p = Body.safeParse(await req.json().catch(() => null));
  if (!p.success) return Response.json({ error: "invalid" }, { status: 422, headers: H });
  if (!(await allow(req, "otp-try", 6, 600, p.data.phone))) return tooMany();
  const token = verifyCode(p.data.phone, p.data.code);
  return token ? Response.json({ token }, { headers: H }) : Response.json({ error: "wrong_code" }, { status: 422, headers: H });
}
