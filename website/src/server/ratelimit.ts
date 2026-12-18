import "server-only";
import { createHash } from "node:crypto";
import { supabase, supabaseConfigured } from "./supabase";

const mem = new Map<string, number[]>();
const who = (req: Request) => {
  const ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || req.headers.get("x-real-ip") || "unknown";
  return createHash("sha256").update(ip + (process.env.RATE_SALT ?? "22n")).digest("hex").slice(0, 24);
};

/** True if this caller may proceed: at most `max` calls per `secs` seconds for `name`. Fails open if the database is down. */
export async function allow(req: Request, name: string, max: number, secs: number, extra = ""): Promise<boolean> {
  const key = `${name}:${who(req)}${extra ? ":" + createHash("sha256").update(extra.toLowerCase()).digest("hex").slice(0, 12) : ""}`;
  if (supabaseConfigured()) {
    try { const { data, error } = await supabase().rpc("rate_hit", { p_key: key, p_max: max, p_secs: secs }); if (!error) return data === true; } catch { /* fall through to memory */ }
  }
  const now = Date.now(), hits = (mem.get(key) ?? []).filter((t) => now - t < secs * 1000);
  if (hits.length >= max) { mem.set(key, hits); return false; }
  hits.push(now); mem.set(key, hits);
  if (mem.size > 5000) mem.clear();
  return true;
}
export const tooMany = () => Response.json({ error: "rate_limited" }, { status: 429, headers: { "cache-control": "no-store", "retry-after": "60" } });
