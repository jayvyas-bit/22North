import { z } from "zod";
import { allow, tooMany } from "../../../../server/ratelimit";
import { otpConfigured, verifyCode } from "../../../../server/otp";
import { supabase, supabaseConfigured } from "../../../../server/supabase";

export const dynamic = "force-dynamic";
const H = { "cache-control": "no-store" };
const Body = z.object({ phone: z.string().trim().regex(/^[6-9]\d{9}$/), code: z.string().trim().max(6) }).strict();

// Sign in with a number the owner linked earlier. A correct code gives a one-time token the browser swaps for a session.
// A number that is not linked answers exactly like a wrong code, so this cannot be used to find out who has an account.
export async function POST(req: Request) {
  if (!otpConfigured() || !supabaseConfigured()) return Response.json({ error: "unavailable" }, { status: 503, headers: H });
  const p = Body.safeParse(await req.json().catch(() => null));
  if (!p.success) return Response.json({ error: "invalid" }, { status: 422, headers: H });
  if (!(await allow(req, "otp-try", 6, 600, p.data.phone)) || !(await allow(req, "phone-login-ip", 20, 600))) return tooMany();
  const fail = () => Response.json({ error: "wrong_code" }, { status: 422, headers: H });
  if (!verifyCode(p.data.phone, p.data.code)) return fail();
  const { data: row } = await supabase().from("login_phones").select("user_id").eq("phone", p.data.phone).maybeSingle();
  if (!row) return fail();
  const { data: u } = await supabase().auth.admin.getUserById(row.user_id);
  if (!u?.user?.email || !u.user.email_confirmed_at) return fail();
  const { data: link, error } = await supabase().auth.admin.generateLink({ type: "magiclink", email: u.user.email });
  const hash = link?.properties?.hashed_token;
  return error || !hash ? Response.json({ error: "failed" }, { status: 500, headers: H }) : Response.json({ tokenHash: hash }, { headers: H });
}
