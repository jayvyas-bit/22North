import { z } from "zod";
import { allow, tooMany } from "../../../../server/ratelimit";
import { otpConfigured, verifyCode } from "../../../../server/otp";
import { supabase, supabaseConfigured } from "../../../../server/supabase";

export const dynamic = "force-dynamic";
const H = { "cache-control": "no-store" };
const Body = z.object({ phone: z.string().trim().regex(/^[6-9]\d{9}$/), code: z.string().trim().max(6) }).strict();

async function who(req: Request) {
  if (!supabaseConfigured()) return null;
  const token = /^Bearer (.+)$/.exec(req.headers.get("authorization") ?? "")?.[1];
  if (!token) return null;
  const { data, error } = await supabase().auth.getUser(token);
  return error || !data.user?.email_confirmed_at ? null : data.user;
}

// Which number (last 4 digits only) is linked to the signed-in account.
export async function GET(req: Request) {
  if (!(await allow(req, "login-phone-get", 60, 600))) return tooMany();
  const u = await who(req);
  if (!u) return Response.json({ error: "unauthorized" }, { status: 401, headers: H });
  const { data } = await supabase().from("login_phones").select("phone").eq("user_id", u.id).maybeSingle();
  return Response.json({ available: otpConfigured(), last4: data?.phone ? data.phone.slice(-4) : null }, { headers: H });
}
// Link a number after proving it with the code sent to it.
export async function POST(req: Request) {
  if (!otpConfigured()) return Response.json({ error: "unavailable" }, { status: 503, headers: H });
  const u = await who(req);
  if (!u) return Response.json({ error: "unauthorized" }, { status: 401, headers: H });
  const p = Body.safeParse(await req.json().catch(() => null));
  if (!p.success) return Response.json({ error: "invalid" }, { status: 422, headers: H });
  if (!(await allow(req, "otp-try", 6, 600, p.data.phone))) return tooMany();
  if (!verifyCode(p.data.phone, p.data.code)) return Response.json({ error: "wrong_code" }, { status: 422, headers: H });
  const { data: taken } = await supabase().from("login_phones").select("user_id").eq("phone", p.data.phone).maybeSingle();
  if (taken && taken.user_id !== u.id) return Response.json({ error: "in_use" }, { status: 409, headers: H });
  await supabase().from("login_phones").delete().eq("user_id", u.id);
  const { error } = await supabase().from("login_phones").insert({ phone: p.data.phone, user_id: u.id });
  return error ? Response.json({ error: "failed" }, { status: 500, headers: H }) : Response.json({ ok: true, last4: p.data.phone.slice(-4) }, { headers: H });
}
export async function DELETE(req: Request) {
  if (!(await allow(req, "login-phone-del", 10, 600))) return tooMany();
  const u = await who(req);
  if (!u) return Response.json({ error: "unauthorized" }, { status: 401, headers: H });
  await supabase().from("login_phones").delete().eq("user_id", u.id);
  return Response.json({ ok: true }, { headers: H });
}
