import { z } from "zod";
import { allow, tooMany } from "../../../server/ratelimit";
import { supabase, supabaseConfigured } from "../../../server/supabase";

export const dynamic = "force-dynamic";
const H = { "cache-control": "no-store" };
const Body = z.object({ email: z.string().trim().toLowerCase().email().max(120), website: z.string().max(0).optional() }).strict(); // `website` is a honeypot

// "Tell me about the next batch": stores one address. Saying yes twice is fine and says nothing about who is already on the list.
export async function POST(req: Request) {
  if (!(await allow(req, "subscribe", 6, 3600))) return tooMany();
  const raw = await req.text();
  if (raw.length > 1000) return Response.json({ error: "too_large" }, { status: 413, headers: H });
  let json: unknown; try { json = JSON.parse(raw); } catch { return Response.json({ error: "bad_request" }, { status: 400, headers: H }); }
  const p = Body.safeParse(json);
  if (!p.success) return Response.json({ error: "invalid" }, { status: 422, headers: H });
  if (!supabaseConfigured()) return Response.json({ error: "unavailable" }, { status: 503, headers: H }); // never claim we saved it
  const { error } = await supabase().from("subscribers").upsert({ email: p.data.email, source: "home" }, { onConflict: "email", ignoreDuplicates: true });
  if (error) return Response.json({ error: "failed" }, { status: 500, headers: H });
  return Response.json({ ok: true }, { status: 201, headers: H });
}
