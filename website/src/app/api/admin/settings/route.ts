import { revalidatePath } from "next/cache";
import { requireAdmin } from "../../../../server/admin";
import { logAdmin } from "../../../../server/audit";
import { getSettings, dropSettingsCache } from "../../../../server/settings";
import { supabase, supabaseConfigured } from "../../../../server/supabase";
import { ShopSettingsSchema, withCostDefaults } from "../../../../site/shop-settings";

export const dynamic = "force-dynamic";
const H = { "cache-control": "no-store" };

export async function GET(req: Request) {
  if (!(await requireAdmin(req, "settings.manage"))) return Response.json({ error: "forbidden" }, { status: 403, headers: H });
  dropSettingsCache();
  return Response.json({ settings: await getSettings(), canEdit: supabaseConfigured() }, { headers: H });
}
export async function PUT(req: Request) {
  const who = await requireAdmin(req, "settings.manage");
  if (!who) return Response.json({ error: "forbidden" }, { status: 403, headers: H });
  const p = ShopSettingsSchema.safeParse(await req.json().catch(() => null));
  if (!p.success || !supabaseConfigured()) return Response.json({ error: "invalid" }, { status: 422, headers: H });
  const before = await getSettings();
  const next = { ...withCostDefaults({ codFirstMaxRupees: before.codFirstMaxRupees, prepaidKind: before.prepaidKind, prepaidValue: before.prepaidValue, prepaidCapRupees: before.prepaidCapRupees, gatewayFeePct: before.gatewayFeePct, courierCostRupees: before.courierCostRupees, ...p.data }), fragrances: p.data.fragrances ?? before.fragrances, collections: p.data.collections ?? before.collections }; // the shipping form does not send fragrances; keep what is saved
  const { error } = await supabase().from("settings").upsert({ key: "shop", value: next, updated_at: new Date().toISOString() });
  if (error) return Response.json({ error: "failed" }, { status: 500, headers: H });
  const changed = (Object.keys(next) as (keyof typeof next)[]).filter((k) => JSON.stringify(next[k]) !== JSON.stringify(before[k]));
  await logAdmin(who.email, "settings", "shop", changed.join(", ") || "no change");
  dropSettingsCache();
  revalidatePath("/", "layout");
  return Response.json({ ok: true }, { headers: H });
}
