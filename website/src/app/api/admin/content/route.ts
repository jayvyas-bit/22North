import { z } from "zod";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "../../../../server/admin";
import { logAdmin } from "../../../../server/audit";
import { getContent, dropContentCache } from "../../../../server/content";
import { supabase, supabaseConfigured } from "../../../../server/supabase";
import { Announcement, Hero, FaqItem, Policy, POLICY_SLUGS, DEFAULT_CONTENT, overridesOf, type Resolved } from "../../../../site/content-schema";

export const dynamic = "force-dynamic";
const H = { "cache-control": "no-store" };
const Body = z.object({ announcement: Announcement, hero: Hero, faq: z.array(FaqItem).max(30), policies: z.record(z.string(), Policy) }).strict()
  .refine((b) => Object.keys(b.policies).every((k) => POLICY_SLUGS.includes(k)), { message: "unknown_page" });

export async function GET(req: Request) {
  if (!(await requireAdmin(req))) return Response.json({ error: "forbidden" }, { status: 403, headers: H });
  dropContentCache();
  return Response.json({ content: await getContent(), defaults: DEFAULT_CONTENT, canEdit: supabaseConfigured() }, { headers: H });
}
export async function PUT(req: Request) {
  const who = await requireAdmin(req);
  if (!who) return Response.json({ error: "forbidden" }, { status: 403, headers: H });
  const p = Body.safeParse(await req.json().catch(() => null));
  if (!p.success) return Response.json({ error: "invalid", detail: p.error.issues[0]?.message + " at " + p.error.issues[0]?.path.join(".") }, { status: 422, headers: H });
  if (!supabaseConfigured()) return Response.json({ error: "no_database" }, { status: 422, headers: H });
  const before = await getContent();
  const next: Resolved = { ...p.data, policies: { ...DEFAULT_CONTENT.policies, ...p.data.policies } };
  const { error } = await supabase().from("site_content").upsert({ key: "site", value: overridesOf(next), updated_at: new Date().toISOString() });
  if (error) return Response.json({ error: /site_content/.test(error.message) ? "migration_missing" : "failed" }, { status: 500, headers: H });
  const j = (x: unknown) => JSON.stringify(x);
  const changed = [j(before.announcement) !== j(next.announcement) && "announcement", j(before.hero) !== j(next.hero) && "homepage headline", j(before.faq) !== j(next.faq) && "FAQ",
    ...Object.keys(next.policies).filter((k) => j(before.policies[k]) !== j(next.policies[k])).map((k) => "page " + k)].filter(Boolean) as string[];
  await logAdmin(who.email, "site content", "site", changed.join(", ") || "no change");
  dropContentCache();
  revalidatePath("/", "layout");
  return Response.json({ ok: true }, { headers: H });
}
