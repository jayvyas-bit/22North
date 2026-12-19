import { z } from "zod";
import { requireAdmin } from "../../../../server/admin";
import { logAdmin } from "../../../../server/audit";
import { orders } from "../../../../server/orders";
import { supabase, supabaseConfigured } from "../../../../server/supabase";
import { buildCustomers, cleanTags, type Meta, type OrderRow } from "../../../../server/customers";

export const dynamic = "force-dynamic";
const H = { "cache-control": "no-store" };
const deny = () => Response.json({ error: "forbidden" }, { status: 403, headers: H });

// One profile per customer, built from their orders. Notes and tags come from customer_meta (migration 0022); without it the list still works, just without notes.
export async function GET(req: Request) {
  if (!(await requireAdmin(req, "customers.view"))) return deny();
  const rows: OrderRow[] = []; let truncated = false, canNote = false;
  const returns: Record<string, number> = {}, meta: Record<string, Meta> = {};
  if (!supabaseConfigured()) {
    for (const o of await orders.list(5000)) rows.push({ email: o.email, status: o.status, method: o.method, totalPaise: o.totalPaise, createdAt: o.createdAt, name: o.name, city: o.city });
  } else {
    const cap = 20_000;
    for (let from = 0; from < cap; from += 1000) {
      const cols = "email,status,method,total_paise,created_at,ship_name,phone,ship_city,ship_state";
      let r: { data: any[] | null; error: unknown } = await supabase().from("orders").select(cols + ",whatsapp_optin").order("created_at", { ascending: false }).range(from, from + 999);
      if (r.error) r = await supabase().from("orders").select(cols).order("created_at", { ascending: false }).range(from, from + 999); // migration 0015 not run
      if (r.error) return Response.json({ error: "failed" }, { status: 500, headers: H });
      for (const x of (r.data ?? [])) rows.push({ email: x.email, status: x.status, method: x.method, totalPaise: x.total_paise, createdAt: x.created_at, name: x.ship_name, phone: x.phone, city: x.ship_city, state: x.ship_state, whatsapp: x.whatsapp_optin });
      if ((r.data?.length ?? 0) < 1000) break;
      if (from + 1000 >= cap) truncated = true;
    }
    const rr = await supabase().from("return_requests").select("email").limit(20_000);
    for (const x of rr.data ?? []) { const k = String(x.email).toLowerCase(); returns[k] = (returns[k] ?? 0) + 1; }
    const mm = await supabase().from("customer_meta").select("email,tags,note").limit(20_000);
    if (!mm.error) { canNote = true; for (const x of mm.data ?? []) meta[x.email] = { tags: x.tags ?? [], note: x.note ?? "" }; }
  }
  return Response.json({ customers: buildCustomers(rows, returns, meta), truncated, canNote }, { headers: H });
}

// Save tags and the private note for one customer.
export async function PUT(req: Request) {
  const who = await requireAdmin(req, "customers.edit");
  if (!who) return deny();
  const p = z.object({ email: z.string().trim().toLowerCase().email().max(120), tags: z.array(z.string().max(60)).max(20), note: z.string().max(2000) }).strict().safeParse(await req.json().catch(() => null));
  if (!p.success) return Response.json({ error: "invalid" }, { status: 422, headers: H });
  if (!supabaseConfigured()) return Response.json({ error: "no_database" }, { status: 503, headers: H });
  const tags = cleanTags(p.data.tags);
  const r = await supabase().from("customer_meta").upsert({ email: p.data.email, tags, note: p.data.note, updated_by: who.email, updated_at: new Date().toISOString() });
  if (r.error) return Response.json({ error: /customer_meta/.test(r.error.message) ? "migration_needed" : "failed" }, { status: r.error.code === "42P01" || /customer_meta/.test(r.error.message) ? 503 : 500, headers: H });
  await logAdmin(who.email, "customer notes", p.data.email, tags.join(", "));
  return Response.json({ ok: true, tags }, { headers: H });
}
