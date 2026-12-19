import { z } from "zod";
import { requireAdmin } from "../../../../../server/admin";
import { logAdmin } from "../../../../../server/audit";
import { orders } from "../../../../../server/orders";
import { priceCart } from "../../../../../server/pricing";
import { getSettings } from "../../../../../server/settings";
import { allow, tooMany } from "../../../../../server/ratelimit";
import { readJson } from "../../../../../server/admin-input";
import { report } from "../../../../../server/errors";

export const dynamic = "force-dynamic";
const H = { "cache-control": "no-store" };
const SOURCES = ["WhatsApp", "Instagram", "Phone call", "Studio or event", "Other"] as const;
const text = (n: number) => z.string().trim().min(1).max(n);
const Body = z.object({
  items: z.array(z.object({ key: z.string().regex(/^p\d+-\d+-0$/), qty: z.number().int().min(1).max(20) })).min(1).max(30),
  payment: z.enum(["paid", "cod"]),
  paidVia: z.enum(["UPI", "Bank transfer", "Cash"]).optional(),
  source: z.enum(SOURCES),
  name: text(80), phone: z.string().trim().regex(/^[6-9]\d{9}$/),
  email: z.union([z.literal(""), z.string().trim().toLowerCase().email().max(120)]).default(""),
  line1: text(120), line2: z.string().trim().max(120).default(""), city: text(60), state: text(40), pincode: z.string().trim().regex(/^[1-9]\d{5}$/),
  shippingRupees: z.number().int().min(0).max(100000).optional(),
  discountRupees: z.number().int().min(0).max(1000000).optional(),
  note: z.string().trim().max(500).default(""),
  idempotencyKey: z.string().uuid(),
}).strict();

// An order taken outside the website (WhatsApp, a call, a stall). Priced from the catalogue like any other order, so stock is held and the invoice, tracking and shipping all work.
export async function POST(req: Request) {
  const who = await requireAdmin(req, "orders.manage");
  if (!who) return Response.json({ error: "forbidden" }, { status: 403, headers: H });
  if (!(await allow(req, "admin-manual", 30, 60))) return tooMany();
  const p = Body.safeParse(await readJson(req, 12_000));
  if (!p.success) return Response.json({ error: "invalid", fields: p.error.issues.map((i) => i.path.join(".")) }, { status: 422, headers: H });
  const b = p.data;
  const priced = await priceCart(b.items, "online", b.pincode); // "online" so the cash-on-delivery limits do not apply to the owner
  if ("error" in priced) return Response.json({ error: priced.error }, { status: 422, headers: H });
  const cfg = await getSettings();
  if (b.payment === "paid" && who.role !== "owner" && priced.subtotalPaise - Math.min(priced.subtotalPaise, (b.discountRupees ?? 0) * 100) <= 0) return Response.json({ error: "owner_only" }, { status: 403, headers: H }); // a staff member cannot mark a free order as paid
  if (b.shippingRupees !== undefined) priced.shippingPaise = b.shippingRupees * 100;
  priced.discountPaise = Math.min(priced.subtotalPaise, (b.discountRupees ?? 0) * 100);
  priced.codFeePaise = b.payment === "cod" ? cfg.codFeeRupees * 100 : 0;
  priced.totalPaise = priced.subtotalPaise - priced.discountPaise + priced.shippingPaise + priced.codFeePaise;
  const { items: _i, payment, paidVia, source, shippingRupees: _s, discountRupees: _d, note, idempotencyKey, ...cust } = b;
  let created;
  try { created = await orders.create(idempotencyKey, { status: "placed", input: { ...cust, method: payment === "cod" ? "cod" : "online" }, priced }); }
  catch (e) { await report(e, { where: "admin.manual.create" }); return Response.json({ error: "db_failed", message: "Could not save the order. Nothing was created. Try again." }, { status: 503, headers: H }); }
  if ("error" in created) return Response.json(created.error === "out_of_stock" ? { error: "out_of_stock", lineKey: created.lineKey } : { error: created.error }, { status: 409, headers: H });
  // The same key sent again (double click, retry after a network error) returns the same order. The follow-up steps are repeated safely, so a retry also finishes a half-done order.
  try {
    const cur = created.replay ? await orders.get(created.id) : null;
    if (payment === "paid" && (!created.replay || cur?.status === "placed")) { await orders.setPaymentRef(created.id, `manual:${paidVia ?? "other"}`); await orders.update(created.id, { status: "paid", from: "placed" }); }
    if (!created.replay || !cur?.note) await orders.update(created.id, { note: [`Manual order (${source}${payment === "paid" ? `, paid by ${paidVia ?? "other means"}` : ", cash on delivery"}).`, note].filter(Boolean).join(" ") });
    if (!created.replay) await logAdmin(who.email, "manual order", created.id, `${source}, ₹${created.totalPaise / 100}`);
  } catch (e) {
    await report(e, { where: "admin.manual.followup", extra: { order: created.id } });
    await logAdmin(who.email, "MANUAL ORDER INCOMPLETE", created.id, "Order and stock saved, but marking it paid or adding the note failed. Open it in Orders and fix by hand.");
    return Response.json({ error: "incomplete", message: `Order ${created.id} was saved and stock is held, but it could not be marked as paid or noted. Open it in Orders and check it. Do not enter it again.`, id: created.id }, { status: 500, headers: H });
  }
  return Response.json({ ok: true, id: created.id, totalPaise: created.totalPaise }, { headers: H });
}
