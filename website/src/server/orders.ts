import "server-only";
import type { CheckoutInput } from "./checkout-schema";
import type { Priced } from "./pricing";
import { supabase, supabaseConfigured } from "./supabase";
import { awardStars, restoreStars } from "./stars";
import { makeClaim, isClaim, claimStale, hasAwb } from "./order-flow";

export type Status = "awaiting_payment" | "placed" | "paid" | "packed" | "shipped" | "delivered" | "cancelled" | "refunded";
export type NewOrder = { status: "placed" | "awaiting_payment"; input: Omit<CheckoutInput, "items" | "idempotencyKey">; priced: Priced; couponKind?: string };
export type Created = { id: string; status: Status; replay: boolean; totalPaise: number } | { error: "out_of_stock"; lineKey: string } | { error: "coupon_invalid" };
export type PaidResult = "paid" | "duplicate" | "unknown_order" | "already_paid" | "late_paid" | "late_refund";
export type OrderView = { phone?: string; name?: string; city?: string; pincode?: string; id: string; status: Status; method: "online" | "cod"; email: string; totalPaise: number; subtotalPaise: number; discountPaise?: number; couponCode?: string; shippingPaise: number; codFeePaise: number; trackingRef: string | null; courier?: "delhivery" | "shadowfax" | null; note?: string; codConfirmed?: boolean; addressRequested?: boolean; deliveryIssue?: "ndr" | "rto_initiated" | "rto_delivered"; ndrAttempts?: number; createdAt: string; lines: { productId?: string; name: string; option: string; qty: number; unitPaise: number }[] };

// Storage seam. Supabase when configured; otherwise an in-memory store so local dev works (not durable).
export type OrderQuery = { status?: string; q?: string; offset: number; limit: number };
export type LightOrder = { email: string; status: string; method: string; totalPaise: number; createdAt: string };
export interface OrderStore {
  /** One page of orders, newest first, filtered and searched in the database. `status` may be "ship" (paid or placed with no shipment yet). */
  page(q: OrderQuery): Promise<{ rows: OrderView[]; total: number }>;
  /** Orders per status, plus "ship" and "all". */
  counts(): Promise<Record<string, number>>;
  /** Just the money columns of the newest orders (up to `cap`), for dashboard and customer totals. */
  light(sinceISO: string | null, cap: number): Promise<{ rows: LightOrder[]; truncated: boolean }>;
  create(key: string, o: NewOrder): Promise<Created>;
  /** True if an order was already placed with this idempotency key (a double click or retry), so it is not a new order. */
  hasKey(key: string): Promise<boolean>;
  get(id: string): Promise<OrderView | null>;
  setPaymentRef(id: string, ref: string): Promise<void>;
  /** Razorpay payment id (pay_…) once paid; before that the payment-link id. Never sent to the browser. */
  paymentRef(id: string): Promise<string | null>;
  /** Atomic and idempotent. See PaidResult; only "paid" and "late_paid" mean the order is now paid. */
  markPaid(eventId: string, type: string, orderId: string, paymentRef: string): Promise<PaidResult>;
  /** Cancels an unpaid/placed/paid/packed order and gives back stock, gift balance and the coupon use. False if it was not cancellable. */
  cancel(id: string): Promise<boolean>;
  /** Unpaid online orders older than `minutes`. */
  stale(minutes: number): Promise<string[]>;
  list(limit: number): Promise<OrderView[]>;
  byEmail(email: string, limit: number): Promise<OrderView[]>;
  /** `from` / `expectTracking` make the change conditional (compare-and-set): false if the order is no longer in that status / has other tracking, so two admins or a double click cannot both apply it. */
  update(id: string, patch: { status?: Status; trackingRef?: string; courier?: "delhivery" | "shadowfax" | null; note?: string; codConfirmed?: boolean; from?: Status | Status[]; expectTracking?: string }): Promise<boolean>;
  /** Reserves the right to book a courier shipment for this order. Returns a claim token, or null when it already has a shipment, another booking is in progress, or it is not in a shippable status. */
  claimShipment(id: string): Promise<string | null>;
  /** Gives the reservation back after a failed booking. */
  releaseClaim(id: string, claim: string): Promise<void>;
  /** False when migration 0027 (orders.courier) has not been run. Then only Delhivery can be booked, because nothing could remember another courier. */
  courierSaved(): Promise<boolean>;
  /** Replace the delivery address (admin, before the parcel ships). */
  setAddress(id: string, a: { name: string; phone: string; line1: string; line2: string; city: string; state: string; pincode: string }): Promise<boolean>;
  /** Marks (or clears) "the shop asked the customer for a better address". False if migration 0035 has not been run. */
  setAddressRequested(id: string, on: boolean): Promise<boolean>;
  /** Total refunded so far, in paise. */
  refunded(id: string): Promise<number>;
  /** Atomically adds to the refunded total (negative releases). Returns the new total, or null if it would exceed what was paid. */
  addRefunded(id: string, paise: number): Promise<number | null>;
  /** Sequential GST invoice number, assigned on first request and then fixed. */
  invoiceNo(id: string): Promise<string | null>;
  /** Refunded amount and delivery state for many orders in one go (reports). */
  extras(ids: string[]): Promise<Map<string, { refundedPaise: number; state: string }>>;
  /** True only if the customer ticked the WhatsApp box at checkout. */
  whatsappOptIn(id: string): Promise<boolean>;
  /** Delivery address, for creating a courier shipment. Never sent to the browser. */
  address(id: string): Promise<{ name: string; phone: string; line1: string; line2: string; city: string; state: string; pincode: string } | null>;
  /** Orders that are safe to erase for good: unpaid or cancelled, older than an hour, with no payment, refund, shipment or invoice behind them. */
  purgeable(): Promise<string[]>;
  /** Erases those orders (and their lines). Re-checks the same rules, so an order that changed meanwhile is kept. Returns how many went. */
  purge(ids: string[]): Promise<number>;
}

const view = (r: any): OrderView => ({
  id: r.id, status: r.status, method: r.method, email: r.email, totalPaise: r.total_paise, subtotalPaise: r.subtotal_paise, shippingPaise: r.shipping_paise,
  phone: r.phone ?? undefined, name: r.ship_name ?? undefined, city: r.ship_city ?? undefined, pincode: r.ship_pincode ?? undefined, codFeePaise: r.cod_fee_paise, discountPaise: r.discount_paise ?? 0, couponCode: r.coupon_code ?? undefined, trackingRef: r.tracking_ref, courier: r.courier === "shadowfax" ? "shadowfax" : r.courier === "delhivery" ? "delhivery" : null, deliveryIssue: r.delivery_issue ?? undefined, ndrAttempts: r.ndr_attempts ?? undefined, note: r.admin_note ?? "", codConfirmed: !!r.cod_confirmed_at, addressRequested: !!r.address_requested_at, createdAt: r.created_at,
  lines: (r.order_lines ?? []).map((l: any) => ({ productId: l.product_id, name: l.name, option: l.option, qty: l.qty, unitPaise: l.unit_paise })),
});

// The one rule for what may be erased. Used to list candidates and again in the delete itself.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const purgeRules = (qb: any, cutoff: string) => qb.in("status", ["awaiting_payment", "cancelled"]).is("invoice_no", null).eq("refunded_paise", 0).lt("created_at", cutoff).or("tracking_ref.is.null,tracking_ref.eq.").or("payment_ref.is.null,payment_ref.not.like.pay_%");

const supa = {
  async create(key, o) {
    const { input: i, priced: p } = o;
    const { data, error } = await supabase().rpc("place_order", { p: {
      idempotency_key: key, status: o.status, method: i.method, email: i.email, phone: i.phone, name: i.name, line1: i.line1, line2: i.line2 ?? "", city: i.city, state: i.state, pincode: i.pincode,
      subtotal_paise: p.subtotalPaise, shipping_paise: p.shippingPaise, cod_fee_paise: p.codFeePaise, total_paise: p.totalPaise,
      discount_paise: p.discountPaise, coupon_code: p.couponCode ?? null, coupon_kind: o.couponKind ?? null, whatsapp: !!i.whatsapp,
      lines: p.lines.map((l) => ({ line_key: l.key, product_id: l.key.split("-")[0], name: l.name, option: l.option ?? "", qty: l.qty, unit_paise: l.unitPaise })),
    } });
    if (error) throw new Error("place_order failed: " + error.message);
    if (data.error === "out_of_stock") return { error: "out_of_stock", lineKey: data.line_key };
    if (data.error === "coupon_invalid") return { error: "coupon_invalid" };
    return { id: data.id, status: data.status, replay: data.replay, totalPaise: data.total_paise ?? p.totalPaise };
  },
  async hasKey(key) {
    const { data } = await supabase().from("orders").select("id").eq("idempotency_key", key).maybeSingle();
    return !!data;
  },
  async get(id) {
    const { data, error } = await supabase().from("orders").select("*, order_lines(*)").eq("id", id).maybeSingle();
    if (error) throw new Error(error.message);
    return data ? view(data) : null;
  },
  async paymentRef(id) { const { data } = await supabase().from("orders").select("payment_ref").eq("id", id).maybeSingle(); return data?.payment_ref ?? null; },
  async setPaymentRef(id, ref) { await supabase().from("orders").update({ payment_ref: ref, updated_at: new Date().toISOString() }).eq("id", id); },
  async markPaid(eventId, type, orderId, paymentRef) {
    const { data, error } = await supabase().rpc("mark_paid", { p_event: eventId, p_type: type, p_order: orderId, p_ref: paymentRef });
    if (error) throw new Error("mark_paid failed: " + error.message); // the webhook then answers 500 and Razorpay retries
    return data as PaidResult;
  },
  async cancel(id) {
    const { data, error } = await supabase().rpc("cancel_order", { p_id: id });
    if (error) throw new Error("cancel_order failed: " + error.message);
    if (data === true) await restoreStars({ orderId: id }).catch(() => {}); // North Rituals spent on this order go back
    return data === true;
  },
  async stale(minutes) {
    const cutoff = new Date(Date.now() - minutes * 60_000).toISOString();
    const { data } = await supabase().from("orders").select("id").eq("status", "awaiting_payment").lt("created_at", cutoff).limit(100);
    return (data ?? []).map((r: any) => r.id);
  },
  async purgeable() {
    const cutoff = new Date(Date.now() - 60 * 60_000).toISOString();
    const { data, error } = await purgeRules(supabase().from("orders").select("id"), cutoff).limit(1000);
    if (error) throw new Error("purgeable failed: " + error.message);
    return (data ?? []).map((r: any) => r.id);
  },
  async purge(ids) {
    const cutoff = new Date(Date.now() - 60 * 60_000).toISOString();
    let n = 0;
    for (let i = 0; i < ids.length; i += 100) {
      const { data, error } = await purgeRules(supabase().from("orders").delete(), cutoff).in("id", ids.slice(i, i + 100)).select("id");
      if (error) throw new Error("purge failed: " + error.message);
      n += data?.length ?? 0;
    }
    return n;
  },
} as OrderStore;

const STATUS_ALL = ["awaiting_payment", "placed", "paid", "packed", "shipped", "delivered", "cancelled", "refunded"];
supa.page = async ({ status, q, offset, limit }) => {
  let qb = supabase().from("orders").select("*, order_lines(*)", { count: "exact" });
  if (status === "ship") qb = qb.in("status", ["paid", "placed"]).or("tracking_ref.is.null,tracking_ref.eq.");
  else if (status === "cod_confirm") qb = qb.eq("method", "cod").in("status", ["paid", "placed"]).or("tracking_ref.is.null,tracking_ref.eq.").is("cod_confirmed_at", null);
  else if (status === "ndr") qb = qb.eq("delivery_issue", "ndr");
  else if (status === "rto") qb = qb.in("delivery_issue", ["rto_initiated", "rto_delivered"]);
  else if (status && STATUS_ALL.includes(status)) qb = qb.eq("status", status);
  const term = (q ?? "").replace(/[,()*%_\\"']/g, " ").trim().slice(0, 60);
  if (term) qb = qb.or(["id", "email", "ship_name", "tracking_ref", "ship_pincode", "ship_city", "phone"].map((c) => `${c}.ilike.%${term}%`).join(","));
  const { data, error, count } = await qb.order("created_at", { ascending: false }).range(offset, offset + limit - 1);
  if (error) throw new Error(error.message);
  return { rows: (data ?? []).map(view), total: count ?? 0 };
};
supa.counts = async () => {
  const c = async (f: (qb: any) => any) => { const r = await f(supabase().from("orders").select("id", { count: "exact", head: true })); return r.count ?? 0; };
  const entries = await Promise.all([
    ["all", c((qb) => qb)], ["ship", c((qb) => qb.in("status", ["paid", "placed"]).or("tracking_ref.is.null,tracking_ref.eq."))],
    ["cod_confirm", c((qb) => qb.eq("method", "cod").in("status", ["paid", "placed"]).or("tracking_ref.is.null,tracking_ref.eq.").is("cod_confirmed_at", null)).catch(() => 0)],
    ["ndr", c((qb) => qb.eq("delivery_issue", "ndr")).catch(() => 0)], ["rto", c((qb) => qb.in("delivery_issue", ["rto_initiated", "rto_delivered"])).catch(() => 0)],
    ...STATUS_ALL.map((s) => [s, c((qb) => qb.eq("status", s))] as const),
  ].map(async ([k, v]) => [k as string, await v] as const));
  return Object.fromEntries(entries);
};
supa.light = async (since, cap) => {
  const out: LightOrder[] = [];
  for (let from = 0; from < cap; from += 1000) {
    let qb = supabase().from("orders").select("email,status,method,total_paise,created_at");
    if (since) qb = qb.gte("created_at", since);
    const { data, error } = await qb.order("created_at", { ascending: false }).range(from, Math.min(from + 999, cap - 1));
    if (error) throw new Error(error.message);
    for (const r of data ?? []) out.push({ email: r.email, status: r.status, method: r.method, totalPaise: r.total_paise, createdAt: r.created_at });
    if ((data?.length ?? 0) < 1000) return { rows: out, truncated: false };
  }
  return { rows: out, truncated: true };
};
supa.list = async (limit) => {
  const { data, error } = await supabase().from("orders").select("*, order_lines(*)").order("created_at", { ascending: false }).limit(limit);
  if (error) throw new Error(error.message);
  return (data ?? []).map(view);
};
supa.byEmail = async (email, limit) => {
  const safe = email.replace(/[\\%_]/g, (c) => "\\" + c);
  const { data, error } = await supabase().from("orders").select("*, order_lines(*)").ilike("email", safe).order("created_at", { ascending: false }).limit(limit);
  if (error) throw new Error(error.message);
  return (data ?? []).map(view);
};
let courierCol: { ok: boolean; at: number } | null = null;
async function courierColumn(): Promise<boolean> {
  if (courierCol && (courierCol.ok || Date.now() - courierCol.at < 60_000)) return courierCol.ok;
  const r = await supabase().from("orders").select("courier").limit(1);
  courierCol = { ok: !r.error, at: Date.now() };
  return courierCol.ok;
}
supa.courierSaved = courierColumn;
supa.update = async (id, patch) => {
  const row: Record<string, unknown> = { updated_at: new Date().toISOString() };
  // Cancelling goes through the database function first so stock, gift balance and the coupon use are given back.
  // That function is atomic and safe to repeat, so a cancel that already happened is not a failure.
  let status = patch.status, cancelled = false;
  if (status === "cancelled" && (await supa.cancel(id))) { status = undefined; cancelled = true; }
  if (status) row.status = status;
  if (patch.trackingRef !== undefined) row.tracking_ref = patch.trackingRef;
  // Without migration 0027 there is no column: a Delhivery booking (or clearing) just skips it, anything else must fail loudly rather than be forgotten.
  if (patch.courier !== undefined && (await courierColumn())) row.courier = patch.courier === "delhivery" ? null : patch.courier;
  else if (patch.courier === "shadowfax") throw new Error("orders.courier column missing: run migration 0027_courier.sql");
  if (patch.note !== undefined) row.admin_note = patch.note;
  if (patch.codConfirmed !== undefined) row.cod_confirmed_at = patch.codConfirmed ? new Date().toISOString() : null;
  let qb = supabase().from("orders").update(row).eq("id", id);
  if (!cancelled && patch.from) qb = Array.isArray(patch.from) ? qb.in("status", patch.from) : qb.eq("status", patch.from);
  if (patch.expectTracking !== undefined) qb = qb.eq("tracking_ref", patch.expectTracking);
  const { data, error } = await qb.select("id");
  if (error) throw new Error(error.message);
  if (patch.status === "delivered" && (data ?? []).length > 0) await awardStars(id).catch(() => {}); // North Rituals are earned on delivery, once
  return cancelled || (data ?? []).length > 0;
};
supa.claimShipment = async (id) => {
  const { data: o, error } = await supabase().from("orders").select("status, tracking_ref").eq("id", id).maybeSingle();
  if (error) throw new Error(error.message);
  const ref: string | null = o?.tracking_ref || null;
  if (!o || !["paid", "placed", "packed"].includes(o.status) || hasAwb(ref) || (ref && isClaim(ref) && !claimStale(ref))) return null;
  const claim = makeClaim();
  let qb = supabase().from("orders").update({ tracking_ref: claim, updated_at: new Date().toISOString() }).eq("id", id).in("status", ["paid", "placed", "packed"]);
  qb = ref === null ? qb.or("tracking_ref.is.null,tracking_ref.eq.") : qb.eq("tracking_ref", ref);
  const r = await qb.select("id");
  if (r.error) throw new Error(r.error.message);
  return (r.data ?? []).length === 1 ? claim : null;
};
supa.releaseClaim = async (id, claim) => { await supabase().from("orders").update({ tracking_ref: "", updated_at: new Date().toISOString() }).eq("id", id).eq("tracking_ref", claim); };

supa.invoiceNo = async (id) => {
  const { data, error } = await supabase().rpc("assign_invoice", { p_id: id });
  if (error) throw new Error(error.message);
  return (data as string | null) ?? null;
};

supa.setAddress = async (id, a) => {
  const { data, error } = await supabase().from("orders").update({ ship_name: a.name, phone: a.phone, ship_line1: a.line1, ship_line2: a.line2, ship_city: a.city, ship_state: a.state, ship_pincode: a.pincode, updated_at: new Date().toISOString() }).eq("id", id).select("id");
  if (error) throw new Error(error.message);
  if ((data ?? []).length) await supabase().from("orders").update({ address_requested_at: null }).eq("id", id); // the customer answered; ignored if migration 0035 is not run yet
  return (data ?? []).length > 0;
};
supa.setAddressRequested = async (id, on) => {
  const { error } = await supabase().from("orders").update({ address_requested_at: on ? new Date().toISOString() : null }).eq("id", id);
  return !error;
};
supa.refunded = async (id) => { const { data } = await supabase().from("orders").select("refunded_paise").eq("id", id).maybeSingle(); return data?.refunded_paise ?? 0; };
supa.addRefunded = async (id, paise) => {
  const { data, error } = await supabase().rpc("add_refund", { p_id: id, p_paise: paise });
  if (error) throw new Error("add_refund failed: " + error.message);
  return typeof data === "number" ? data : null;
};

supa.extras = async (ids) => {
  const out = new Map<string, { refundedPaise: number; state: string }>();
  for (let i = 0; i < ids.length; i += 200) {
    const { data, error } = await supabase().from("orders").select("id, refunded_paise, ship_state").in("id", ids.slice(i, i + 200));
    if (error) throw new Error(error.message);
    for (const r of data ?? []) out.set(r.id, { refundedPaise: r.refunded_paise ?? 0, state: r.ship_state ?? "" });
  }
  return out;
};
supa.whatsappOptIn = async (id) => {
  const { data, error } = await supabase().from("orders").select("whatsapp_optin").eq("id", id).maybeSingle();
  return !error && data?.whatsapp_optin === true;
};
supa.address = async (id) => {
  const { data, error } = await supabase().from("orders").select("ship_name, phone, ship_line1, ship_line2, ship_city, ship_state, ship_pincode").eq("id", id).maybeSingle();
  if (error) throw new Error(error.message);
  return data ? { name: data.ship_name, phone: data.phone, line1: data.ship_line1, line2: data.ship_line2 ?? "", city: data.ship_city, state: data.ship_state, pincode: data.ship_pincode } : null;
};

const mem = new Map<string, OrderView & { key: string }>();
const memAddr = new Map<string, { name: string; phone: string; line1: string; line2: string; city: string; state: string; pincode: string }>();
const memWa = new Set<string>();
const events = new Set<string>();
const memInv = new Map<string, string>();
const memRef = new Map<string, number>();
const fyNow = () => { const d = new Date(Date.now() + 5.5 * 3600_000), y = d.getUTCFullYear() % 100, a = d.getUTCMonth() >= 3 ? y : y - 1; return `${a}-${a + 1}`; };
const memory: OrderStore = {
  async create(key, o) {
    const hit = [...mem.values()].find((x) => x.key === key);
    if (hit) return { id: hit.id, status: hit.status, replay: true, totalPaise: hit.totalPaise };
    const id = "22N-" + crypto.randomUUID().replace(/-/g, "").slice(0, 8).toUpperCase();
    const p = o.priced;
    if (o.input.whatsapp) memWa.add(id);
    memAddr.set(id, { name: o.input.name, phone: o.input.phone, line1: o.input.line1, line2: o.input.line2 ?? "", city: o.input.city, state: o.input.state, pincode: o.input.pincode });
    mem.set(id, { key, id, status: o.status, method: o.input.method, email: o.input.email, totalPaise: p.totalPaise, subtotalPaise: p.subtotalPaise, discountPaise: p.discountPaise, couponCode: p.couponCode, shippingPaise: p.shippingPaise, codFeePaise: p.codFeePaise, trackingRef: null, createdAt: new Date().toISOString(), lines: p.lines.map((l) => ({ name: l.name, option: l.option ?? "", qty: l.qty, unitPaise: l.unitPaise })) });
    return { id, status: o.status, replay: false, totalPaise: p.totalPaise };
  },
  async hasKey(key) { return [...mem.values()].some((x) => x.key === key); },
  async get(id) { return mem.get(id) ?? null; },
  async setPaymentRef() {},
  async paymentRef() { return null; },
  async markPaid(eventId, _t, orderId) {
    if (events.has(eventId)) return "duplicate";
    events.add(eventId);
    const o = mem.get(orderId); if (!o) return "unknown_order";
    if (o.status === "awaiting_payment" || o.status === "cancelled") { const late = o.status === "cancelled"; o.status = "paid"; return late ? "late_paid" : "paid"; }
    return "already_paid";
  },
  async cancel(id) { const o = mem.get(id); if (o && ["awaiting_payment", "placed", "paid", "packed"].includes(o.status)) { o.status = "cancelled"; return true; } return false; },
  async stale() { return []; },
  async list(n) { return [...mem.values()].slice(-n).reverse(); },
  async page({ status, q, offset, limit }) {
    const t = (q ?? "").toLowerCase();
    const all = [...mem.values()].reverse().filter((o) => (!status || (status === "ship" ? ["paid", "placed"].includes(o.status) && !o.trackingRef : status === "cod_confirm" ? o.method === "cod" && ["paid", "placed"].includes(o.status) && !o.trackingRef && !o.codConfirmed : o.status === status)) && (!t || `${o.id} ${o.email} ${o.trackingRef ?? ""}`.toLowerCase().includes(t)));
    return { rows: all.slice(offset, offset + limit), total: all.length };
  },
  async counts() { const c: Record<string, number> = { all: mem.size, ship: 0, cod_confirm: 0 }; for (const o of mem.values()) { c[o.status] = (c[o.status] ?? 0) + 1; if (["paid", "placed"].includes(o.status) && !o.trackingRef) { c.ship++; if (o.method === "cod" && !o.codConfirmed) c.cod_confirm++; } } return c; },
  async light(since) { return { rows: [...mem.values()].filter((o) => !since || o.createdAt >= since).map((o) => ({ email: o.email, status: o.status, method: o.method, totalPaise: o.totalPaise, createdAt: o.createdAt })), truncated: false }; },
  async byEmail(email, n) { return [...mem.values()].filter((o) => o.email.toLowerCase() === email.toLowerCase()).slice(-n).reverse(); },
  async whatsappOptIn(id) { return memWa.has(id); },
  async extras(ids) { return new Map(ids.map((id) => [id, { refundedPaise: memRef.get(id) ?? 0, state: memAddr.get(id)?.state ?? "" }])); },
  async courierSaved() { return true; },
  async address(id) { return memAddr.get(id) ?? null; },
  async setAddress(id, a) { const o = mem.get(id); if (!o) return false; memAddr.set(id, a); o.addressRequested = false; return true; },
  async setAddressRequested(id, on) { const o = mem.get(id); if (!o) return false; o.addressRequested = on; return true; },
  async refunded(id) { return memRef.get(id) ?? 0; },
  async addRefunded(id, p) { const o = mem.get(id); const n = (memRef.get(id) ?? 0) + p; if (!o || n < 0 || n > o.totalPaise) return null; memRef.set(id, n); return n; },
  async invoiceNo(id) { if (!mem.has(id)) return null; if (!memInv.has(id)) memInv.set(id, `22N/${fyNow()}/${String(memInv.size + 1).padStart(4, "0")}`); return memInv.get(id)!; },
  async claimShipment(id) { const o = mem.get(id); if (!o || !["paid", "placed", "packed"].includes(o.status) || hasAwb(o.trackingRef) || (o.trackingRef && isClaim(o.trackingRef) && !claimStale(o.trackingRef))) return null; o.trackingRef = makeClaim(); return o.trackingRef; },
  async releaseClaim(id, claim) { const o = mem.get(id); if (o && o.trackingRef === claim) o.trackingRef = null; },
  async purgeable() { return [...mem.values()].filter((o) => ["awaiting_payment", "cancelled"].includes(o.status) && !o.trackingRef && Date.now() - Date.parse(o.createdAt) > 3_600_000).map((o) => o.id); },
  async purge(ids) { let n = 0; for (const id of ids) { const o = mem.get(id); if (o && ["awaiting_payment", "cancelled"].includes(o.status) && !o.trackingRef && mem.delete(id)) n++; } return n; },
  async update(id, p) { const o = mem.get(id); if (!o) return false; if (p.from && !(Array.isArray(p.from) ? p.from : [p.from]).includes(o.status) && p.status !== "cancelled") return false; if (p.expectTracking !== undefined && (o.trackingRef ?? "") !== p.expectTracking) return false; if (p.status === "cancelled") await memory.cancel(id); if (p.status) o.status = p.status; if (p.trackingRef !== undefined) o.trackingRef = p.trackingRef; if (p.courier !== undefined) o.courier = p.courier; if (p.note !== undefined) o.note = p.note; if (p.codConfirmed !== undefined) o.codConfirmed = p.codConfirmed; return true; },
};

export const orders: OrderStore = supabaseConfigured() ? supa : memory;
