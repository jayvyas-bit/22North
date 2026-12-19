import { z } from "zod";
import { requireAdmin } from "../../../../server/admin";
import { logAdmin } from "../../../../server/audit";
import { supabase, supabaseConfigured } from "../../../../server/supabase";

export const dynamic = "force-dynamic";
const H = { "cache-control": "no-store" };
const Code = z.string().trim().toUpperCase().regex(/^[A-Z0-9_-]{3,24}$/);
const Create = z.object({
  code: Code, kind: z.enum(["percent", "flat", "shipping"]), value: z.number().int().min(0).max(100000).default(0),
  minSubtotalRupees: z.number().int().min(0).max(1000000).default(0),
  maxUses: z.number().int().min(1).max(1000000).nullable().default(null),
  expiresAt: z.string().datetime({ offset: true }).nullable().default(null),
  startsAt: z.string().datetime({ offset: true }).nullable().default(null),
  firstOrderOnly: z.boolean().default(false),
  oncePerCustomer: z.boolean().default(false),
  maxDiscountRupees: z.number().int().min(1).max(1000000).nullable().default(null), // cap, percent codes only
  productIds: z.array(z.string().regex(/^p\d+$/)).max(200).default([]),
  collections: z.array(z.string().trim().min(1).max(30)).max(20).default([]),
}).strict()
  .refine((c) => c.kind === "shipping" || c.value >= 1, { message: "value_needed" })
  .refine((c) => c.kind !== "percent" || c.value <= 100, { message: "percent_over_100" })
  .refine((c) => c.kind === "percent" || c.maxDiscountRupees === null, { message: "cap_percent_only" })
  .refine((c) => !c.startsAt || !c.expiresAt || c.startsAt < c.expiresAt, { message: "starts_after_ends" });

export async function GET(req: Request) {
  if (!(await requireAdmin(req, "coupons.manage"))) return Response.json({ error: "forbidden" }, { status: 403, headers: H });
  if (!supabaseConfigured()) return Response.json({ coupons: [] }, { headers: H });
  const { data } = await supabase().from("coupons").select("*").order("created_at", { ascending: false });
  return Response.json({ coupons: data ?? [] }, { headers: H });
}
export async function POST(req: Request) {
  const who = await requireAdmin(req, "coupons.manage");
  if (!who) return Response.json({ error: "forbidden" }, { status: 403, headers: H });
  const p = Create.safeParse(await req.json().catch(() => null));
  if (!p.success || !supabaseConfigured()) return Response.json({ error: "invalid", detail: p.success ? undefined : p.error.issues[0]?.message }, { status: 422, headers: H });
  const c = p.data;
  const fancy = c.kind === "shipping" || c.startsAt || c.firstOrderOnly || c.oncePerCustomer || c.maxDiscountRupees || c.productIds.length || c.collections.length;
  // Plain percent / flat codes use only the original columns, so they still save before the 0021 migration has been run.
  const row: Record<string, unknown> = { code: c.code, kind: c.kind, value: c.kind === "shipping" ? 0 : c.value, min_subtotal_rupees: c.minSubtotalRupees, max_uses: c.maxUses, expires_at: c.expiresAt };
  if (fancy) Object.assign(row, { starts_at: c.startsAt, first_order_only: c.firstOrderOnly, once_per_customer: c.oncePerCustomer, max_discount_rupees: c.maxDiscountRupees, product_ids: c.productIds.length ? c.productIds : null, collections: c.collections.length ? c.collections : null });
  const { error } = await supabase().from("coupons").insert(row);
  if (error) {
    if (error.code === "23505") return Response.json({ error: "exists" }, { status: 409, headers: H });
    const old = fancy && ["42703", "PGRST204", "23514"].includes(error.code ?? ""); // missing column or old check constraint: the update has not been run
    return Response.json({ error: old ? "migration_needed" : "failed" }, { status: old ? 409 : 500, headers: H });
  }
  await logAdmin(who.email, "coupon created", c.code, c.kind === "percent" ? `${c.value}%` : c.kind === "shipping" ? "free shipping" : `₹${c.value}`);
  return Response.json({ ok: true }, { headers: H });
}
export async function PATCH(req: Request) {
  const who = await requireAdmin(req, "coupons.manage");
  if (!who) return Response.json({ error: "forbidden" }, { status: 403, headers: H });
  const p = z.object({ code: Code, active: z.boolean() }).strict().safeParse(await req.json().catch(() => null));
  if (!p.success || !supabaseConfigured()) return Response.json({ error: "invalid" }, { status: 422, headers: H });
  const { error } = await supabase().from("coupons").update({ active: p.data.active }).eq("code", p.data.code);
  if (!error) await logAdmin(who.email, p.data.active ? "coupon on" : "coupon off", p.data.code);
  return error ? Response.json({ error: "failed" }, { status: 500, headers: H }) : Response.json({ ok: true }, { headers: H });
}
export async function DELETE(req: Request) {
  const who = await requireAdmin(req, "coupons.manage");
  if (!who) return Response.json({ error: "forbidden" }, { status: 403, headers: H });
  const p = z.object({ code: Code }).strict().safeParse(await req.json().catch(() => null));
  if (!p.success || !supabaseConfigured()) return Response.json({ error: "invalid" }, { status: 422, headers: H });
  const { error } = await supabase().from("coupons").delete().eq("code", p.data.code);
  if (!error) await logAdmin(who.email, "coupon deleted", p.data.code);
  return error ? Response.json({ error: "failed" }, { status: 500, headers: H }) : Response.json({ ok: true }, { headers: H });
}
