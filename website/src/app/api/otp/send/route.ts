import { z } from "zod";
import { allow, tooMany } from "../../../../server/ratelimit";
import { otpConfigured, sendCode } from "../../../../server/otp";

export const dynamic = "force-dynamic";
const H = { "cache-control": "no-store" };
const Body = z.object({ phone: z.string().trim().regex(/^[6-9]\d{9}$/) }).strict();

export async function POST(req: Request) {
  const p = Body.safeParse(await req.json().catch(() => null));
  if (!p.success) return Response.json({ error: "invalid" }, { status: 422, headers: H });
  if (!otpConfigured()) return Response.json({ required: false }, { headers: H });
  if (!(await allow(req, "otp-ip", 8, 3600)) || !(await allow(req, "otp-phone", 3, 1800, p.data.phone))) return tooMany();
  return (await sendCode(p.data.phone)) ? Response.json({ required: true, sent: true }, { headers: H }) : Response.json({ error: "send_failed" }, { status: 502, headers: H });
}
