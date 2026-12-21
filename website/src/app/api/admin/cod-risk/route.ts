import { z } from "zod";
import { requireAdmin } from "../../../../server/admin";
import { logAdmin } from "../../../../server/audit";
import { report } from "../../../../server/errors";
import { getRules, saveRules, listIssues, markContacted, restockUndelivered } from "../../../../server/cod-risk";
import { adapterForOrder } from "../../../../server/couriers";
import { orders } from "../../../../server/orders";
import { supabaseConfigured } from "../../../../server/supabase";

export const dynamic = "force-dynamic";
const H = { "cache-control": "no-store" };
const Id = z.string().regex(/^22N-[0-9A-F]{8}$/);
const Rules = z.object({
  blockPhones: z.array(z.string().max(30)).max(2000), blockEmails: z.array(z.string().max(120)).max(2000), blockPincodes: z.array(z.string().max(10)).max(2000),
  autoBlockOn: z.boolean(), autoBlockAfter: z.number().int().min(1).max(20), maxRupees: z.number().int().min(0).max(1_000_000),
}).strict();
const Act = z.object({ id: Id, action: z.enum(["contacted", "cancel", "received"]) }).strict();

export async function GET(req: Request) {
  if (!(await requireAdmin(req, "orders.view"))) return Response.json({ error: "forbidden" }, { status: 403, headers: H });
  const [rules, issues] = await Promise.all([getRules(), listIssues()]);
  return Response.json({ rules, rows: issues.rows, ready: issues.ready, canEdit: supabaseConfigured() }, { headers: H });
}
// Rules: owner only.
export async function PUT(req: Request) {
  const who = await requireAdmin(req);
  if (!who) return Response.json({ error: "forbidden" }, { status: 403, headers: H });
  const p = Rules.safeParse(await req.json().catch(() => null));
  if (!p.success) return Response.json({ error: "invalid" }, { status: 422, headers: H });
  try {
    const rules = await saveRules(p.data);
    await logAdmin(who.email, "cod rules saved", "", `${rules.blockPhones.length} phones, ${rules.blockEmails.length} emails, ${rules.blockPincodes.length} pincodes; auto ${rules.autoBlockOn ? rules.autoBlockAfter : "off"}; cap ${rules.maxRupees}`);
    return Response.json({ ok: true, rules }, { headers: H });
  } catch (e) { await report(e, { where: "cod-risk.save" }); return Response.json({ error: "failed" }, { status: 500, headers: H }); }
}
export async function PATCH(req: Request) {
  const who = await requireAdmin(req, "orders.manage"); // cancelling and restocking needs the same permission as everywhere else
  if (!who) return Response.json({ error: "forbidden" }, { status: 403, headers: H });
  const p = Act.safeParse(await req.json().catch(() => null));
  if (!p.success || !supabaseConfigured()) return Response.json({ error: "invalid" }, { status: 422, headers: H });
  const { id, action } = p.data;
  try {
    if (action === "contacted") {
      const ok = await markContacted(id);
      if (ok) await logAdmin(who.email, "undelivered: customer reached", id);
      return ok ? Response.json({ ok: true }, { headers: H }) : Response.json({ error: "not_found" }, { status: 404, headers: H });
    }
    const o = await orders.get(id);
    if (!o) return Response.json({ error: "not_found" }, { status: 404, headers: H });
    // Cancel: also tell the courier to stop (best effort; it may already be on its way back). Received: the parcel is physically back.
    if (action === "cancel" && o.trackingRef && adapterForOrder(o).configured()) await adapterForOrder(o).cancel(o.trackingRef).catch(() => {});
    const ok = await restockUndelivered(id, action === "received");
    if (!ok) return Response.json({ error: "not_allowed" }, { status: 409, headers: H }); // already cancelled/restocked, or not in a state that allows it
    await logAdmin(who.email, action === "received" ? "RTO received, restocked" : "undelivered: cancelled, restocked", id);
    return Response.json({ ok: true }, { headers: H });
  } catch (e) { await report(e, { where: "cod-risk.action", extra: { id, action } }); return Response.json({ error: "failed" }, { status: 500, headers: H }); }
}
