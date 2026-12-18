import "server-only";
import type { CheckoutInput } from "./checkout-schema";
import type { Priced } from "./pricing";
import { supabase, supabaseConfigured } from "./supabase";

export type Status = "awaiting_payment" | "placed" | "paid" | "packed" | "shipped" | "delivered" | "cancelled" | "refunded";
export type NewOrder = { status: "placed" | "awaiting_payment"; input: Omit<CheckoutInput, "items" | "idempotencyKey">; priced: Priced };
export type Created = { id: string; status: Status; replay: boolean } | { error: "out_of_stock"; lineKey: string };
export type OrderView = { id: string; status: Status; method: "online" | "cod"; email: string; totalPaise: number; subtotalPaise: number; discountPaise?: number; couponCode?: string; shippingPaise: number; codFeePaise: number; trackingRef: string | null; note?: string; createdAt: string; lines: { name: string; option: string; qty: number; unitPaise: number }[] };

// Storage seam. Supabase when configured; otherwise an in-memory store so local dev works (not durable).
export interface OrderStore {
  create(key: string, o: NewOrder): Promise<Created>;
  get(id: string): Promise<OrderView | null>;
  setPaymentRef(id: string, ref: string): Promise<void>;
  /** Razorpay payment id (pay_…) once paid; before that the payment-link id. Never sent to the browser. */
  paymentRef(id: string): Promise<string | null>;
  /** Idempotent: returns false when this provider event was already handled. */
  markPaid(eventId: string, type: string, orderId: string, paymentRef: string): Promise<boolean>;
  cancel(id: string): Promise<void>;
  /** Unpaid online orders older than `minutes`. */
  stale(minutes: number): Promise<string[]>;
  list(limit: number): Promise<OrderView[]>;
  byEmail(email: string, limit: number): Promise<OrderView[]>;
  update(id: string, patch: { status?: Status; trackingRef?: string; note?: string }): Promise<boolean>;
  /** Replace the delivery address (admin, before the parcel ships). */
  setAddress(id: string, a: { name: string; phone: string; line1: string; line2: string; city: string; state: string; pincode: string }): Promise<boolean>;
  /** Total refunded so far, in paise. */
  refunded(id: string): Promise<number>;
  addRefunded(id: string, paise: number): Promise<void>;
  /** Sequential GST invoice number, assigned on first request and then fixed. */
  invoiceNo(id: string): Promise<string | null>;
  /** True only if the customer ticked the WhatsApp box at checkout. */
  whatsappOptIn(id: string): Promise<boolean>;
  /** Delivery address, for creating a courier shipment. Never sent to the browser. */
  address(id: string): Promise<{ name: string; phone: string; line1: string; line2: string; city: string; state: string; pincode: string } | null>;
}

const view = (r: any): OrderView => ({
  id: r.id, status: r.status, method: r.method, email: r.email, totalPaise: r.total_paise, subtotalPaise: r.subtotal_paise, shippingPaise: r.shipping_paise,
  codFeePaise: r.cod_fee_paise, discountPaise: r.discount_paise ?? 0, couponCode: r.coupon_code ?? undefined, trackingRef: r.tracking_ref, note: r.admin_note ?? "", createdAt: r.created_at,
  lines: (r.order_lines ?? []).map((l: any) => ({ name: l.name, option: l.option, qty: l.qty, unitPaise: l.unit_paise })),
});

const supa = {
  async create(key, o) {
    const { input: i, priced: p } = o;
    const { data, error } = await supabase().rpc("place_order", { p: {
      idempotency_key: key, status: o.status, method: i.method, email: i.email, phone: i.phone, name: i.name, line1: i.line1, line2: i.line2 ?? "", city: i.city, state: i.state, pincode: i.pincode,
      subtotal_paise: p.subtotalPaise, shipping_paise: p.shippingPaise, cod_fee_paise: p.codFeePaise, total_paise: p.totalPaise,
      lines: p.lines.map((l) => ({ line_key: l.key, product_id: l.key.split("-")[0], name: l.name, option: l.option ?? "", qty: l.qty, unit_paise: l.unitPaise })),
    } });
    if (error) throw new Error("place_order failed: " + error.message);
    if (data.error === "out_of_stock") return { error: "out_of_stock", lineKey: data.line_key };
    if (!data.replay && p.discountPaise > 0) await supabase().from("orders").update({ discount_paise: p.discountPaise, coupon_code: p.couponCode ?? null }).eq("id", data.id);
    if (!data.replay && i.whatsapp) await supabase().from("orders").update({ whatsapp_optin: true }).eq("id", data.id); // a missing column must not fail the order
    return { id: data.id, status: data.status, replay: data.replay };
  },
  async get(id) {
    const { data, error } = await supabase().from("orders").select("*, order_lines(*)").eq("id", id).maybeSingle();
    if (error) throw new Error(error.message);
    return data ? view(data) : null;
  },
  async paymentRef(id) { const { data } = await supabase().from("orders").select("payment_ref").eq("id", id).maybeSingle(); return data?.payment_ref ?? null; },
  async setPaymentRef(id, ref) { await supabase().from("orders").update({ payment_ref: ref, updated_at: new Date().toISOString() }).eq("id", id); },
  async markPaid(eventId, type, orderId, paymentRef) {
    const { error } = await supabase().from("payment_events").insert({ event_id: eventId, type, order_id: orderId });
    if (error) { if (error.code === "23505") return false; throw new Error(error.message); }
    await supabase().from("orders").update({ status: "paid", payment_ref: paymentRef, updated_at: new Date().toISOString() }).eq("id", orderId).in("status", ["awaiting_payment", "cancelled"]);
    return true;
  },
  async cancel(id) { await supabase().rpc("cancel_order", { p_id: id }); },
  async stale(minutes) {
    const cutoff = new Date(Date.now() - minutes * 60_000).toISOString();
    const { data } = await supabase().from("orders").select("id").eq("status", "awaiting_payment").lt("created_at", cutoff).limit(100);
    return (data ?? []).map((r: any) => r.id);
  },
} as OrderStore;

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
supa.update = async (id, patch) => {
  const row: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (patch.status) row.status = patch.status;
  if (patch.trackingRef !== undefined) row.tracking_ref = patch.trackingRef;
  if (patch.note !== undefined) row.admin_note = patch.note;
  const { data, error } = await supabase().from("orders").update(row).eq("id", id).select("id");
  if (error) throw new Error(error.message);
  if (patch.status === "cancelled") await supabase().rpc("cancel_order", { p_id: id });
  return (data ?? []).length > 0;
};

supa.invoiceNo = async (id) => {
  const { data, error } = await supabase().rpc("assign_invoice", { p_id: id });
  if (error) throw new Error(error.message);
  return (data as string | null) ?? null;
};

supa.setAddress = async (id, a) => {
  const { data, error } = await supabase().from("orders").update({ name: a.name, phone: a.phone, line1: a.line1, line2: a.line2, city: a.city, state: a.state, pincode: a.pincode, updated_at: new Date().toISOString() }).eq("id", id).select("id");
  if (error) throw new Error(error.message);
  return (data ?? []).length > 0;
};
supa.refunded = async (id) => { const { data } = await supabase().from("orders").select("refunded_paise").eq("id", id).maybeSingle(); return data?.refunded_paise ?? 0; };
supa.addRefunded = async (id, paise) => { const cur = await supa.refunded(id); await supabase().from("orders").update({ refunded_paise: cur + paise }).eq("id", id); };

supa.whatsappOptIn = async (id) => {
  const { data, error } = await supabase().from("orders").select("whatsapp_optin").eq("id", id).maybeSingle();
  return !error && data?.whatsapp_optin === true;
};
supa.address = async (id) => {
  const { data, error } = await supabase().from("orders").select("name, phone, line1, line2, city, state, pincode").eq("id", id).maybeSingle();
  if (error) throw new Error(error.message);
  return data ? { name: data.name, phone: data.phone, line1: data.line1, line2: data.line2 ?? "", city: data.city, state: data.state, pincode: data.pincode } : null;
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
    if (hit) return { id: hit.id, status: hit.status, replay: true };
    const id = "22N-" + crypto.randomUUID().replace(/-/g, "").slice(0, 8).toUpperCase();
    const p = o.priced;
    if (o.input.whatsapp) memWa.add(id);
    memAddr.set(id, { name: o.input.name, phone: o.input.phone, line1: o.input.line1, line2: o.input.line2 ?? "", city: o.input.city, state: o.input.state, pincode: o.input.pincode });
    mem.set(id, { key, id, status: o.status, method: o.input.method, email: o.input.email, totalPaise: p.totalPaise, subtotalPaise: p.subtotalPaise, discountPaise: p.discountPaise, couponCode: p.couponCode, shippingPaise: p.shippingPaise, codFeePaise: p.codFeePaise, trackingRef: null, createdAt: new Date().toISOString(), lines: p.lines.map((l) => ({ name: l.name, option: l.option ?? "", qty: l.qty, unitPaise: l.unitPaise })) });
    return { id, status: o.status, replay: false };
  },
  async get(id) { return mem.get(id) ?? null; },
  async setPaymentRef() {},
  async paymentRef() { return null; },
  async markPaid(eventId, _t, orderId) { if (events.has(eventId)) return false; events.add(eventId); const o = mem.get(orderId); if (o) o.status = "paid"; return true; },
  async cancel(id) { const o = mem.get(id); if (o && (o.status === "awaiting_payment" || o.status === "placed")) o.status = "cancelled"; },
  async stale() { return []; },
  async list(n) { return [...mem.values()].slice(-n).reverse(); },
  async byEmail(email, n) { return [...mem.values()].filter((o) => o.email.toLowerCase() === email.toLowerCase()).slice(-n).reverse(); },
  async whatsappOptIn(id) { return memWa.has(id); },
  async address(id) { return memAddr.get(id) ?? null; },
  async setAddress(id, a) { if (!mem.has(id)) return false; memAddr.set(id, a); return true; },
  async refunded(id) { return memRef.get(id) ?? 0; },
  async addRefunded(id, p) { memRef.set(id, (memRef.get(id) ?? 0) + p); },
  async invoiceNo(id) { if (!mem.has(id)) return null; if (!memInv.has(id)) memInv.set(id, `22N/${fyNow()}/${String(memInv.size + 1).padStart(4, "0")}`); return memInv.get(id)!; },
  async update(id, p) { const o = mem.get(id); if (!o) return false; if (p.status) o.status = p.status; if (p.trackingRef !== undefined) o.trackingRef = p.trackingRef; if (p.note !== undefined) o.note = p.note; return true; },
};

export const orders: OrderStore = supabaseConfigured() ? supa : memory;
