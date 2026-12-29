import "server-only";
import { counts, type FinOrder } from "./gst";
import { supabase, supabaseConfigured } from "./supabase";

// "What each order really cost you": payment fees, courier charges and parcels that came back. Everything here is an ESTIMATE
// unless a real figure was stored on the order. Integer paise throughout.
export type CostExtra = { issue?: string | null; shipCostPaise?: number | null };
export type CostOpts = { feePct: number; courierPaise: number };
export type CostReport = {
  orders: number; // sales counted
  online: number; cod: number;
  gatewayFeePaise: number; // fee on every paid online order; Razorpay keeps it even when the order is refunded
  courierPaise: number; courierActualOrders: number; // courier charges for the parcels sent; how many of them are real stored figures, the rest estimated
  shippingChargedPaise: number; // what customers paid you for delivery
  netShippingPaise: number; // courier charges minus delivery paid by customers (positive = you are out of pocket)
  rtoCount: number; rtoLossPaise: number; // parcels that came back, and the estimated cost of sending them out and back
  perOrderPaise: number; // fees plus net shipping per counted order
  refundedOnlinePaise: number; // refunds on online orders, whose fee was not given back
};
const sent = (o: FinOrder) => ["shipped", "delivered"].includes(o.status);
const isRto = (x?: CostExtra) => x?.issue === "rto_initiated" || x?.issue === "rto_delivered";

export function buildOrderCost(all: FinOrder[], extra: Map<string, CostExtra>, o: CostOpts): CostReport {
  const r: CostReport = { orders: 0, online: 0, cod: 0, gatewayFeePaise: 0, courierPaise: 0, courierActualOrders: 0, shippingChargedPaise: 0, netShippingPaise: 0, rtoCount: 0, rtoLossPaise: 0, perOrderPaise: 0, refundedOnlinePaise: 0 };
  const fee = Math.max(0, o.feePct) / 100;
  for (const ord of all) {
    const x = extra.get(ord.id);
    if (isRto(x) && ord.status !== "cancelled" && ord.status !== "refunded") { r.rtoCount++; r.rtoLossPaise += (x?.shipCostPaise ?? o.courierPaise) + o.courierPaise; } // out and back; the back leg is always an estimate
    if (isRto(x) || !counts(ord)) continue; // a returned parcel is no sale: its cost is the loss above
    r.orders++;
    if (ord.method === "online") { r.online++; r.gatewayFeePaise += Math.round(ord.totalPaise * fee); r.refundedOnlinePaise += ord.refundedPaise; } else r.cod++;
    if (sent(ord)) {
      const actual = x?.shipCostPaise;
      if (typeof actual === "number" && actual > 0) { r.courierPaise += actual; r.courierActualOrders++; } else r.courierPaise += o.courierPaise;
      r.shippingChargedPaise += ord.shippingPaise + ord.codFeePaise;
    }
  }
  r.netShippingPaise = r.courierPaise - r.shippingChargedPaise;
  r.perOrderPaise = r.orders ? Math.round((r.gatewayFeePaise + r.netShippingPaise) / r.orders) : 0;
  return r;
}

/** Courier problems and stored courier charges for a date range. Empty if the database or the newer columns are missing. */
export async function loadCostExtra(ids: string[]): Promise<Map<string, CostExtra>> {
  const m = new Map<string, CostExtra>();
  if (!supabaseConfigured() || !ids.length) return m;
  for (const cols of ["id,delivery_issue,shipping_cost_paise", "id,delivery_issue"]) { // migration 0028 may not be run: retry without it
    try {
      const { data, error } = await supabase().from("orders").select(cols).in("id", ids.slice(0, 2000));
      if (error) continue;
      for (const r of (data ?? []) as unknown as { id: string; delivery_issue?: string | null; shipping_cost_paise?: number | null }[]) m.set(r.id, { issue: r.delivery_issue ?? null, shipCostPaise: r.shipping_cost_paise ?? null });
      return m;
    } catch { /* try the smaller query */ }
  }
  return m;
}
