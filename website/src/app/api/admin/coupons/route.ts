import { z } from "zod";
import { requireAdmin } from "../../../../server/admin";
import { logAdmin } from "../../../../server/audit";
import { supabase, supabaseConfigured } from "../../../../server/supabase";

export const dynamic = "force-dynamic";
const H = { "cache-control": "no-store" };
const Code = z.string().trim().toUpperCase().regex(/^[A-Z0-9_-]{3,24}$/);
const Create = z.object({
  code: Code, kind: z.enum(["percent", "flat"]), value: z.number().int().min(1).max(100000),
  minSubtotalRupees: z.number().int().min(0).max(1000000).default(0),
  maxUses: z.number().int().min(1).max(1000000).nullable().default(null),
  expiresAt: z.string().datetime({ offset: true }).nullable().default(null),
}).strict().refine((c) => c.kind !== "percent" || c.value <= 100, { message: "percent_over_100" });

export async function GET(req: Request) {
  if (!(await requireAdmin(req))) return Response.json({ error: "forbidden" }, { status: 403, headers: H });
  if (!supabaseConfigured()) return Response.json({ coupons: [] }, { headers: H });
  const { data } = await supabase().from("coupons").select("*").order("created_at", { ascending: false });
  return Response.json({ coupons: data ?? [] }, { headers: H });
}
export async function POST(req: Request) {
  const who = await requireAdmin(req);
  if (!who) return Response.json({ error: "forbidden" }, { status: 403, headers: H });
  const p = Create.safeParse(await req.json().catch(() => null));
  if (!p.success || !supabaseConfigured()) return Response.json({ error: "invalid", detail: p.success ? undefined : p.error.issues[0]?.message }, { status: 422, headers: H });
  const c = p.data;
  const { error } = await supabase().from("coupons").insert({ code: c.code, kind: c.kind, value: c.value, min_subtotal_rupees: c.minSubtotalRupees, max_uses: c.maxUses, expires_at: c.expiresAt });
  if (error) return Response.json({ error: error.code === "23505" ? "exists" : "failed" }, { status: error.code === "23505" ? 409 : 500, headers: H });
  await logAdmin(who.email, "coupon created", c.code, c.kind === "percent" ? `${c.value}%` : `₹${c.value}`);
  return Response.json({ ok: true }, { headers: H });
}
export async function PATCH(req: Request) {
  const who = await requireAdmin(req);
  if (!who) return Response.json({ error: "forbidden" }, { status: 403, headers: H });
  const p = z.object({ code: Code, active: z.boolean() }).strict().safeParse(await req.json().catch(() => null));
  if (!p.success || !supabaseConfigured()) return Response.json({ error: "invalid" }, { status: 422, headers: H });
  const { error } = await supabase().from("coupons").update({ active: p.data.active }).eq("code", p.data.code);
  if (!error) await logAdmin(who.email, p.data.active ? "coupon on" : "coupon off", p.data.code);
  return error ? Response.json({ error: "failed" }, { status: 500, headers: H }) : Response.json({ ok: true }, { headers: H });
}
export async function DELETE(req: Request) {
  const who = await requireAdmin(req);
  if (!who) return Response.json({ error: "forbidden" }, { status: 403, headers: H });
  const p = z.object({ code: Code }).strict().safeParse(await req.json().catch(() => null));
  if (!p.success || !supabaseConfigured()) return Response.json({ error: "invalid" }, { status: 422, headers: H });
  const { error } = await supabase().from("coupons").delete().eq("code", p.data.code);
  if (!error) await logAdmin(who.email, "coupon deleted", p.data.code);
  return error ? Response.json({ error: "failed" }, { status: 500, headers: H }) : Response.json({ ok: true }, { headers: H });
}
