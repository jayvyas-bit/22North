import "server-only";
import { createHash } from "node:crypto";
import { supabase, supabaseConfigured } from "./supabase";

const mem = new Map<string, number[]>();
let lastWarn = 0;
// The shared limiter is down and this instance is counting alone (weaker). Say so in the logs, at most once every 5 minutes, so a log alert on "RATE_LIMIT_FALLBACK" can page the owner.
const warnFallback = (why: string) => { const n = Date.now(); if (n - lastWarn > 300_000) { lastWarn = n; console.error("RATE_LIMIT_FALLBACK: shared limiter unavailable, using per-instance memory:", why); } };
const who = (req: Request) => {
  // Vercel sets x-real-ip itself; Cloudflare sets cf-connecting-ip. Both are written by the platform, not the visitor.
  const xff = (req.headers.get("x-forwarded-for") ?? "").split(",").map((x) => x.trim()).filter(Boolean);
  const ip = req.headers.get("x-real-ip") || req.headers.get("cf-connecting-ip") || xff[xff.length - 1] || "unknown";
  return createHash("sha256").update(ip + (process.env.RATE_SALT ?? "22n")).digest("hex").slice(0, 24);
};

/** True if this caller may proceed: at most `max` calls per `secs` seconds for `name`. With `extra` (a phone, an address) the limit is per that value, whoever asks. Fails open if the database is down. */
export async function allow(req: Request, name: string, max: number, secs: number, extra = ""): Promise<boolean> {
  const key = extra ? `${name}:v:${createHash("sha256").update(extra.toLowerCase()).digest("hex").slice(0, 24)}` : `${name}:${who(req)}`;
  if (supabaseConfigured()) {
    try { const { data, error } = await supabase().rpc("rate_hit", { p_key: key, p_max: max, p_secs: secs }); if (!error) return data === true; warnFallback(error.message); } catch (e) { warnFallback(e instanceof Error ? e.message : "error"); }
  }
  const now = Date.now(), hits = (mem.get(key) ?? []).filter((t) => now - t < secs * 1000);
  if (hits.length >= max) { mem.set(key, hits); return false; }
  hits.push(now); mem.set(key, hits);
  if (mem.size > 5000) mem.clear();
  return true;
}
export const tooMany = () => Response.json({ error: "rate_limited" }, { status: 429, headers: { "cache-control": "no-store", "retry-after": "60" } });
