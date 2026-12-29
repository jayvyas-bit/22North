import { z } from "zod";
import { requireAdmin } from "../../../../server/admin";
import { logAdmin } from "../../../../server/audit";
import { supabase, supabaseConfigured } from "../../../../server/supabase";

export const dynamic = "force-dynamic";
const H = { "cache-control": "no-store" };

export async function GET(req: Request) {
  if (!(await requireAdmin(req, "messages.manage"))) return Response.json({ error: "forbidden" }, { status: 403, headers: H });
  if (!supabaseConfigured()) return Response.json({ messages: [] }, { headers: H });
  const list = (cols: string) => supabase().from("contact_messages").select(cols).order("created_at", { ascending: false }).limit(200);
  let { data, error } = await list("id,name,email,message,handled,created_at,topic");
  if (error) ({ data, error } = await list("id,name,email,message,handled,created_at")); // before migration 0034
  if (error) return Response.json({ error: "failed" }, { status: 500, headers: H });
  return Response.json({ messages: ((data ?? []) as unknown as Record<string, any>[]).map((m) => ({ id: m.id, topic: m.topic ?? null, name: m.name, email: m.email, message: m.message, handled: m.handled, createdAt: m.created_at })) }, { headers: H });
}
export async function PATCH(req: Request) {
  const who = await requireAdmin(req, "messages.manage");
  if (!who) return Response.json({ error: "forbidden" }, { status: 403, headers: H });
  const p = z.object({ id: z.number().int().positive(), handled: z.boolean() }).strict().safeParse(await req.json().catch(() => null));
  if (!p.success || !supabaseConfigured()) return Response.json({ error: "invalid" }, { status: 422, headers: H });
  const { error } = await supabase().from("contact_messages").update({ handled: p.data.handled }).eq("id", p.data.id);
  if (!error) await logAdmin(who.email, p.data.handled ? "message answered" : "message reopened", String(p.data.id));
  return error ? Response.json({ error: "failed" }, { status: 500, headers: H }) : Response.json({ ok: true }, { headers: H });
}
export async function DELETE(req: Request) {
  const who = await requireAdmin(req, "messages.manage");
  if (!who) return Response.json({ error: "forbidden" }, { status: 403, headers: H });
  const p = z.object({ id: z.number().int().positive() }).strict().safeParse(await req.json().catch(() => null));
  if (!p.success || !supabaseConfigured()) return Response.json({ error: "invalid" }, { status: 422, headers: H });
  const { error } = await supabase().from("contact_messages").delete().eq("id", p.data.id);
  if (!error) await logAdmin(who.email, "message deleted", String(p.data.id));
  return error ? Response.json({ error: "failed" }, { status: 500, headers: H }) : Response.json({ ok: true }, { headers: H });
}
