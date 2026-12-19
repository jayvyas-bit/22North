import { z } from "zod";
import { allow, tooMany } from "../../../server/ratelimit";
import { report } from "../../../server/errors";

export const dynamic = "force-dynamic";
const Body = z.object({ message: z.string().max(400), stack: z.string().max(3000).optional(), url: z.string().max(300) }).strict();

// Errors from visitors' browsers. Rate-limited and size-capped so it cannot be used to flood Sentry.
export async function POST(req: Request) {
  if (!process.env.SENTRY_DSN) return new Response(null, { status: 204 });
  if (!(await allow(req, "client-error", 20, 600))) return tooMany();
  const p = Body.safeParse(await req.json().catch(() => null));
  if (!p.success) return new Response(null, { status: 204 });
  const e = new Error(p.data.message); e.stack = p.data.stack;
  await report(e, { where: "browser", extra: { url: p.data.url } });
  return new Response(null, { status: 204 });
}
