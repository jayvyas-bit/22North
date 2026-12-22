import { z } from "zod";
import { allow, tooMany } from "../../../server/ratelimit";
import { checkCod } from "../../../server/cod-risk";

export const dynamic = "force-dynamic";
const json = (body: unknown, status = 200) => Response.json(body, { status, headers: { "cache-control": "no-store" } });

// Asked by the checkout page before the customer reaches "Place order", so Cash on delivery can be shown as unavailable (with the reason)
// instead of failing after they press the button. It uses the same rules as the real checkout, which still checks again when the order is placed.
// Only ever answers yes or a short reason; it never says anything about the customer's history beyond that.
const Body = z.object({ phone: z.string().regex(/^[6-9]\d{9}$/), email: z.string().email().max(120), pincode: z.string().regex(/^[1-9]\d{5}$/), goodsRupees: z.number().min(0).max(1_000_000), totalRupees: z.number().min(0).max(1_000_000) });

export async function POST(req: Request) {
  if (!(await allow(req, "cod-check", 30, 300))) return tooMany();
  const text = await req.text();
  if (text.length > 2_000) return json({ error: "too_large" }, 413);
  let raw: unknown; try { raw = JSON.parse(text); } catch { return json({ error: "bad_json" }, 400); }
  const p = Body.safeParse(raw);
  if (!p.success) return json({ error: "invalid" }, 422);
  const d = await checkCod({ phone: p.data.phone, email: p.data.email, pincode: p.data.pincode, totalPaise: Math.round(p.data.totalRupees * 100), goodsPaise: Math.round(p.data.goodsRupees * 100) });
  return json(d.ok ? { ok: true } : { ok: false, reason: d.reason });
}
