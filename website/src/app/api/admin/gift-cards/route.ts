import { z } from "zod";
import { randomBytes } from "node:crypto";
import { requireAdmin } from "../../../../server/admin";
import { logAdmin } from "../../../../server/audit";
import { supabase, supabaseConfigured } from "../../../../server/supabase";

export const dynamic = "force-dynamic";
const H = { "cache-control": "no-store" };
const Code = z.string().trim().toUpperCase().regex(/^[A-Z0-9_-]{3,24}$/);
const Create = z.object({
  rupees: z.number().int().min(100).max(100000),
  recipientEmail: z.string().email().max(120).nullable().default(null),
  note: z.string().max(200).default(""),
  expiresAt: z.string().datetime({ offset: true }).nullable().default(null),
}).strict();
// No 0/O/1/I so a code read out over the phone is not misheard. Looks like GC-7K2M-9QXD.
const ALPHA = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const newCode = () => { const b = randomBytes(8); const c = [...b].map((x) => ALPHA[x % ALPHA.length]).join(""); return `GC-${c.slice(0, 4)}-${c.slice(4)}`; };

export async function GET(req: Request) {
  if (!(await requireAdmin(req))) return Response.json({ error: "forbidden" }, { status: 403, headers: H });
  if (!supabaseConfigured()) return Response.json({ cards: [] }, { headers: H });
  const { data } = await supabase().from("gift_cards").select("*").order("created_at", { ascending: false });
  return Response.json({ cards: data ?? [] }, { headers: H });
}
export async function POST(req: Request) {
  const who = await requireAdmin(req);
  if (!who) return Response.json({ error: "forbidden" }, { status: 403, headers: H });
  const p = Create.safeParse(await req.json().catch(() => null));
  if (!p.success || !supabaseConfigured()) return Response.json({ error: "invalid" }, { status: 422, headers: H });
  const c = p.data;
  for (let i = 0; i < 5; i++) {
    const code = newCode();
    if ((await supabase().from("coupons").select("code").eq("code", code).maybeSingle()).data) continue; // never share a code with a discount code
    const { error } = await supabase().from("gift_cards").insert({ code, initial_paise: c.rupees * 100, balance_paise: c.rupees * 100, recipient_email: c.recipientEmail, note: c.note || null, expires_at: c.expiresAt });
    if (!error) { await logAdmin(who.email, "gift card issued", code, `₹${c.rupees}`); return Response.json({ ok: true, code }, { headers: H }); }
    if (error.code !== "23505") break;
  }
  return Response.json({ error: "failed" }, { status: 500, headers: H });
}
export async function PATCH(req: Request) {
  const who = await requireAdmin(req);
  if (!who) return Response.json({ error: "forbidden" }, { status: 403, headers: H });
  const p = z.object({ code: Code, active: z.boolean() }).strict().safeParse(await req.json().catch(() => null));
  if (!p.success || !supabaseConfigured()) return Response.json({ error: "invalid" }, { status: 422, headers: H });
  const { error } = await supabase().from("gift_cards").update({ active: p.data.active }).eq("code", p.data.code);
  if (!error) await logAdmin(who.email, p.data.active ? "gift card on" : "gift card off", p.data.code);
  return error ? Response.json({ error: "failed" }, { status: 500, headers: H }) : Response.json({ ok: true }, { headers: H });
}
