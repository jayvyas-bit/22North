import { z } from "zod";
import { requireAdmin } from "../../../../server/admin";
import { logAdmin } from "../../../../server/audit";
import { supabase, supabaseConfigured } from "../../../../server/supabase";

export const dynamic = "force-dynamic";
const H = { "cache-control": "no-store" };

export async function GET(req: Request) {
  if (!(await requireAdmin(req, "reviews.manage"))) return Response.json({ error: "forbidden" }, { status: 403, headers: H });
  if (!supabaseConfigured()) return Response.json({ reviews: [] }, { headers: H });
  const { data } = await supabase().from("reviews").select("*").order("created_at", { ascending: false }).limit(200);
  return Response.json({ reviews: data ?? [] }, { headers: H });
}
export async function PATCH(req: Request) {
  const who = await requireAdmin(req, "reviews.manage");
  if (!who) return Response.json({ error: "forbidden" }, { status: 403, headers: H });
  const p = z.object({ id: z.number().int().positive(), status: z.enum(["approved", "rejected", "pending"]) }).strict().safeParse(await req.json().catch(() => null));
  if (!p.success || !supabaseConfigured()) return Response.json({ error: "invalid" }, { status: 422, headers: H });
  const { error } = await supabase().from("reviews").update({ status: p.data.status }).eq("id", p.data.id);
  if (!error) await logAdmin(who.email, `review ${p.data.status}`, String(p.data.id));
  return error ? Response.json({ error: "failed" }, { status: 500, headers: H }) : Response.json({ ok: true }, { headers: H });
}
export async function DELETE(req: Request) {
  const who = await requireAdmin(req, "reviews.manage");
  if (!who) return Response.json({ error: "forbidden" }, { status: 403, headers: H });
  const p = z.object({ id: z.number().int().positive() }).strict().safeParse(await req.json().catch(() => null));
  if (!p.success || !supabaseConfigured()) return Response.json({ error: "invalid" }, { status: 422, headers: H });
  const { error } = await supabase().from("reviews").delete().eq("id", p.data.id);
  if (!error) await logAdmin(who.email, "review deleted", String(p.data.id));
  return error ? Response.json({ error: "failed" }, { status: 500, headers: H }) : Response.json({ ok: true }, { headers: H });
}
