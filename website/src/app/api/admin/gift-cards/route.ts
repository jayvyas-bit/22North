import { z } from "zod";
import { randomBytes } from "node:crypto";
import { requireAdmin } from "../../../../server/admin";
import { logAdmin } from "../../../../server/audit";
import { supabase, supabaseConfigured } from "../../../../server/supabase";
import { allow, tooMany } from "../../../../server/ratelimit";
import { readJson } from "../../../../server/admin-input";
import { report } from "../../../../server/errors";

export const dynamic = "force-dynamic";
const H = { "cache-control": "no-store" };
const Code = z.string().trim().toUpperCase().regex(/^[A-Z0-9_-]{3,24}$/);
const Create = z.object({
  rupees: z.number().int().min(100).max(100000),
  recipientEmail: z.string().email().max(120).nullable().default(null),
  note: z.string().max(200).default(""),
  expiresAt: z.string().datetime({ offset: true }).nullable().default(null),
  requestId: z.string().uuid().optional(), // one per form fill: sending it twice returns the same card instead of issuing two
}).strict();
// No 0/O/1/I so a code read out over the phone is not misheard. Looks like GC-7K2M-9QXD.
const ALPHA = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const newCode = () => { const b = randomBytes(8); const c = [...b].map((x) => ALPHA[x % ALPHA.length]).join(""); return `GC-${c.slice(0, 4)}-${c.slice(4)}`; };

export async function GET(req: Request) {
  if (!(await requireAdmin(req, "coupons.manage"))) return Response.json({ error: "forbidden" }, { status: 403, headers: H });
  if (!supabaseConfigured()) return Response.json({ cards: [] }, { headers: H });
  const { data, error } = await supabase().from("gift_cards").select("*").order("created_at", { ascending: false }).limit(1000);
  if (error) return Response.json({ error: error.code === "42P01" ? "migration_needed" : "failed", message: error.code === "42P01" ? "Gift cards need database update 0010 to be run in Supabase first." : "Could not load gift cards." }, { status: 503, headers: H });
  return Response.json({ cards: data ?? [] }, { headers: H });
}
export async function POST(req: Request) {
  const who = await requireAdmin(req, "coupons.manage");
  if (!who) return Response.json({ error: "forbidden" }, { status: 403, headers: H });
  if (!(await allow(req, "admin-giftcard", 20, 60))) return tooMany();
  const p = Create.safeParse(await readJson(req, 2000));
  if (!p.success || !supabaseConfigured()) return Response.json({ error: "invalid", message: "Check the fields. Amount is 100 to 100000 rupees." }, { status: 422, headers: H });
  const c = p.data, tag = c.requestId ? ` · req:${c.requestId}` : "";
  if (c.requestId) { // already issued for this very form fill (double click, retry): hand back the same code
    const prev = await supabase().from("admin_log").select("target").eq("action", "gift card issued").like("detail", `%req:${c.requestId}%`).limit(1);
    if (prev.data?.[0]?.target) return Response.json({ ok: true, code: prev.data[0].target, replay: true }, { headers: H });
  }
  for (let i = 0; i < 5; i++) {
    const code = newCode();
    if ((await supabase().from("coupons").select("code").eq("code", code).maybeSingle()).data) continue; // never share a code with a discount code
    const { error } = await supabase().from("gift_cards").insert({ code, initial_paise: c.rupees * 100, balance_paise: c.rupees * 100, recipient_email: c.recipientEmail, note: c.note || null, expires_at: c.expiresAt });
    if (!error) { await logAdmin(who.email, "gift card issued", code, `₹${c.rupees}${tag}`); return Response.json({ ok: true, code }, { headers: H }); }
    if (error.code !== "23505") { await report(new Error(error.message), { where: "admin.giftcard" }); return Response.json({ error: error.code === "42P01" ? "migration_needed" : "failed", message: error.code === "42P01" ? "Gift cards need database update 0010 to be run in Supabase first." : "Could not create the gift card. Nothing was issued." }, { status: 503, headers: H }); }
  }
  return Response.json({ error: "failed", message: "Could not create a unique code. Try again." }, { status: 500, headers: H });
}
export async function PATCH(req: Request) {
  const who = await requireAdmin(req, "coupons.manage");
  if (!who) return Response.json({ error: "forbidden" }, { status: 403, headers: H });
  if (!(await allow(req, "admin-giftcard", 60, 60))) return tooMany();
  const p = z.object({ code: Code, active: z.boolean() }).strict().safeParse(await readJson(req, 500));
  if (!p.success || !supabaseConfigured()) return Response.json({ error: "invalid" }, { status: 422, headers: H });
  const { data, error } = await supabase().from("gift_cards").update({ active: p.data.active }).eq("code", p.data.code).select("code");
  if (error) return Response.json({ error: "failed", message: "Could not update the gift card." }, { status: 503, headers: H });
  if (!data?.length) return Response.json({ error: "not_found", message: "That gift card was not found." }, { status: 404, headers: H });
  await logAdmin(who.email, p.data.active ? "gift card on" : "gift card off", p.data.code);
  return Response.json({ ok: true }, { headers: H });
}
