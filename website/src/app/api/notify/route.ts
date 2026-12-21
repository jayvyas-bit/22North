import { z } from "zod";
import { allow, tooMany } from "../../../server/ratelimit";
import { supabase, supabaseConfigured } from "../../../server/supabase";

export const dynamic = "force-dynamic";
const H = { "cache-control": "no-store" };
const Body = z.object({ lineKey: z.string().regex(/^p\d+-\d+-\d+$/).max(20), email: z.string().trim().toLowerCase().email().max(120) }).strict();

// Stores an email against a sold-out line so the owner can write when it is restocked.
export async function POST(req: Request) {
  if (!(await allow(req, "notify", 10, 3600))) return tooMany();
  const raw = await req.text();
  if (raw.length > 2000) return Response.json({ error: "too_large" }, { status: 413, headers: H });
  let json: unknown; try { json = JSON.parse(raw); } catch { return Response.json({ error: "bad_request" }, { status: 400, headers: H }); }
  const p = Body.safeParse(json);
  if (!p.success) return Response.json({ error: "invalid" }, { status: 422, headers: H });
  if (!(await allow(req, "notify-to", 8, 86400, p.data.email))) return tooMany();
  if (!supabaseConfigured()) return Response.json({ error: "unavailable" }, { status: 503, headers: H }); // never claim we saved it
  {
    const { error } = await supabase().from("notify_requests").upsert({ line_key: p.data.lineKey, email: p.data.email }, { onConflict: "line_key,email", ignoreDuplicates: true });
    if (error) return Response.json({ error: "failed" }, { status: 500, headers: H });
  }
  return Response.json({ ok: true }, { headers: H });
}
