import { z } from "zod";
import { allow } from "../../../server/ratelimit";
import { logEvent } from "../../../server/email-metrics";
import { CAMPAIGN, CAMPAIGNS } from "../../../server/email-metrics-core";

export const dynamic = "force-dynamic";

// Counts one person arriving from an email (once per browser session). The body is only the campaign name: no id, no email, nothing personal.
const Body = z.object({ c: z.string().regex(CAMPAIGN) }).strict();
export async function POST(req: Request) {
  if (!(await allow(req, "email-visit", 60, 600))) return new Response(null, { status: 204 });
  const text = await req.text();
  if (text.length > 200) return new Response(null, { status: 204 });
  let raw: unknown = null; try { raw = JSON.parse(text); } catch { /* ignore */ }
  const p = Body.safeParse(raw);
  if (p.success && p.data.c in CAMPAIGNS) await logEvent(p.data.c, "visit"); // only the names we send, so nobody can fill the table with their own
  return new Response(null, { status: 204 });
}
