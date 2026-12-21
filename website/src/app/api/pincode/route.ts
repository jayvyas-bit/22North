import { allow, tooMany } from "../../../server/ratelimit";
import { fetchT } from "../../../server/http";

export const dynamic = "force-dynamic";

// Pincode -> district and state, for checkout and the delivery check. The browser asks us, not the India Post lookup directly,
// so a shopper's pincode is not sent to a third party from their device, and the answer is cached. Same shape as the lookup's reply.
const cache = new Map<string, { at: number; body: unknown }>();
const DAY = 86_400_000;

export async function GET(req: Request) {
  const pin = new URL(req.url).searchParams.get("pin") ?? "";
  if (!/^[1-9]\d{5}$/.test(pin)) return Response.json({ error: "invalid" }, { status: 422, headers: { "cache-control": "no-store" } });
  const hit = cache.get(pin);
  const ok = (body: unknown) => Response.json(body, { headers: { "cache-control": "public, max-age=3600, s-maxage=86400" } });
  if (hit && Date.now() - hit.at < DAY) return ok(hit.body);
  if (!(await allow(req, "pincode", 60, 60))) return tooMany();
  try {
    const r = await fetchT(`https://api.postalpincode.in/pincode/${pin}`, {}, 5000, "The pincode lookup");
    if (!r.ok) return Response.json({ error: "unavailable" }, { status: 502, headers: { "cache-control": "no-store" } });
    const po = (await r.json())?.[0]?.PostOffice?.[0];
    const body = [{ PostOffice: po ? [{ District: String(po.District ?? ""), State: String(po.State ?? "") }] : null }];
    cache.set(pin, { at: Date.now(), body });
    if (cache.size > 2000) cache.clear();
    return ok(body);
  } catch { return Response.json({ error: "unavailable" }, { status: 502, headers: { "cache-control": "no-store" } }); }
}
