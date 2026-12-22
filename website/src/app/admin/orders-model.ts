// What can happen to an order next, in plain words. Pure (no React), so the list and the order sheet always agree.
// The server still decides everything (order-flow.ts and permissions.ts); this only picks which button to show and explains the ones that are off.
import { can, type Role } from "../../server/permissions";
import { canMove, hasAwb, isClaim } from "../../server/order-flow";
import { courierName, type Courier } from "../../server/couriers/model";

/** The fields of an order this file looks at (the full Order type in AdminViews is a superset). */
export type OrderLike = { id: string; status: string; method: "online" | "cod"; trackingRef: string | null; courier?: string | null; codConfirmed?: boolean; totalPaise: number };

export const STATUS_LABEL: Record<string, string> = { awaiting_payment: "Awaiting payment", placed: "Placed", paid: "Paid", packed: "Packed", shipped: "Shipped", delivered: "Delivered", cancelled: "Cancelled", refunded: "Refunded" };
export const statusLabel = (s: string) => STATUS_LABEL[s] ?? s[0].toUpperCase() + s.slice(1);
export type Tone = "ok" | "warn" | "bad" | "info" | "neutral";
export const STATUS_TONE: Record<string, Tone> = { awaiting_payment: "warn", placed: "info", paid: "info", packed: "warn", shipped: "info", delivered: "ok", cancelled: "bad", refunded: "bad" };

export const MANUAL_STATUSES = ["placed", "paid", "packed", "shipped", "delivered", "cancelled", "refunded"];

export const STEPS = ["Placed", "Packed", "Shipped", "Delivered"] as const;

export const needsCodConfirm = (o: OrderLike) => o.method === "cod" && !o.codConfirmed && !hasShipmentRef(o) && ["paid", "placed"].includes(o.status);
const hasShipmentRef = (o: OrderLike) => !!o.trackingRef;
export const isClosed = (o: OrderLike) => o.status === "cancelled" || o.status === "refunded";

/** How many of the four steps are finished. COD waiting for a phone call has finished none: the call IS the first step. */
export function stepsDone(o: OrderLike): number {
  if (isClosed(o) || o.status === "awaiting_payment") return 0;
  if (o.status === "delivered") return 4;
  if (o.status === "shipped") return 3;
  if (o.status === "packed") return 2;
  return needsCodConfirm(o) ? 0 : 1;
}

export type NextKey = "wait_payment" | "confirm" | "pack" | "ship" | "handoff" | "deliver" | "booking" | "done" | "closed";
export type Next = {
  key: NextKey;
  label: string; // the button
  title: string; // one line above it: where the order is
  hint: string; // one line: what happens when you press it, or why you cannot
  allowed: boolean;
  /** Words for the toast after it worked: says what happened and what is next. */
  done: string;
  /** The confirm question, when the action emails the customer or cannot be undone. */
  ask?: string;
};

/** The single next step for an order, for this role. Always returns something: even a finished order says so. */
export function nextStep(o: OrderLike, role: Role, couriers: Courier[] = ["delhivery"]): Next {
  const booked = courierName(o.courier), many = couriers.length > 1, shipWith = many ? "your chosen courier" : courierName(couriers[0]);
  const ship = can(role, "orders.ship"), manage = can(role, "orders.manage");
  const lock = (n: Omit<Next, "allowed">, ok: boolean, why: string): Next => ({ ...n, allowed: ok, hint: ok ? n.hint : why });
  if (o.status === "cancelled") return { key: "closed", label: "Cancelled", title: "This order was cancelled", hint: "The stock was put back. Nothing more to do.", allowed: false, done: "" };
  if (o.status === "refunded") return { key: "closed", label: "Refunded", title: "This order was refunded", hint: "The money went back to the customer. Nothing more to do.", allowed: false, done: "" };
  if (o.status === "awaiting_payment") return { key: "wait_payment", label: "Waiting for payment", title: "The customer has not paid yet", hint: "It moves on by itself when the payment arrives. If they paid another way, use Change status by hand in the menu.", allowed: false, done: "" };
  if (o.status === "delivered") return { key: "done", label: "Done", title: "Delivered", hint: "Nothing more to do. If something went wrong, refund it or check Returns.", allowed: false, done: "" };
  if (needsCodConfirm(o)) return lock({ key: "confirm", label: "Mark confirmed", title: "Confirm with the customer first", hint: "Call or WhatsApp them to check the address and that they will pay cash on delivery. Then tick it here so it can ship.", done: "Confirmed. Next: pack it." }, manage, "Only the owner or a manager can confirm cash on delivery orders.");
  if (isClaim(o.trackingRef)) return { key: "booking", label: "Booking with the courier", title: "Booking the shipment", hint: "If this stays here for more than a few minutes, check the courier before trying again.", allowed: false, done: "" };
  if (o.status === "packed" && hasAwb(o.trackingRef)) return lock({ key: "handoff", label: "Mark shipped", title: `Packed and booked with ${booked}`, hint: `${booked} marks it shipped when they pick it up. If they already have it, mark it here. The customer is emailed.`, done: "Marked shipped. The customer was emailed. Next: mark delivered when it arrives.", ask: `Mark ${o.id} as shipped? The customer will be emailed.` }, ship, "Only packers, managers and the owner can ship.");
  if (o.status === "packed") return lock({ key: "ship", label: many ? "Choose courier" : `Ship with ${shipWith}`, title: "Packed, ready for the courier", hint: many ? "Compare the couriers and book the one you pick. You get the tracking number." : `Books the pickup with ${shipWith} and gives you the tracking number.`, done: many ? "Shipment booked. Next: print the slip and hand it over." : `Shipment booked with ${shipWith}. Next: print the slip and hand it over.`, ask: o.method === "cod" && !o.codConfirmed ? "This cash on delivery order is not confirmed with the customer yet. Ship anyway?" : undefined }, ship, "Only packers, managers and the owner can ship.");
  if (o.status === "shipped") return lock({ key: "deliver", label: "Mark delivered", title: "On its way to the customer", hint: "Press it when the customer has it. They are told it arrived.", done: "Delivered. That is the last step.", ask: `Mark ${o.id} as delivered? The customer will be emailed.` }, ship, "Only packers, managers and the owner can mark delivered.");
  return lock({ key: "pack", label: "Mark packed", title: o.method === "cod" ? "Confirmed, ready to pack" : "Paid, ready to pack", hint: "Put it in the box, then press this. Next you will ship it.", done: "Packed. Next: ship it." }, ship, "Only packers, managers and the owner can pack.");
}

/** The API call that performs a step. null means the step opens something else (confirm opens the sheet) or is not an action. */
export function stepRequest(key: NextKey): { body: object } | null {
  switch (key) {
    case "confirm": return { body: { codConfirmed: true } };
    case "pack": return { body: { status: "packed" } };
    case "ship": return { body: { action: "ship" } };
    case "handoff": return { body: { status: "shipped" } };
    case "deliver": return { body: { status: "delivered" } };
    default: return null;
  }
}

/** Which manual status changes the order's current state and the role allow. The server checks again. */
export function manualStatuses(o: OrderLike, role: Role): string[] {
  return MANUAL_STATUSES.filter((s) => s !== o.status && canMove(o.status, s) && (s === "refunded" ? can(role, "orders.refund") : s === "paid" ? can(role, "orders.markpaid") : ["packed", "shipped", "delivered"].includes(s) ? can(role, "orders.ship") : can(role, "orders.manage")));
}

/** "2 h ago", "3 days ago". Rounded down, so a number is never bigger than the truth. */
export function ageText(iso: string, now = Date.now()): string {
  const m = Math.max(0, Math.floor((now - new Date(iso).getTime()) / 60000));
  if (m < 1) return "just now";
  if (m < 60) return `${m} min ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h} h ago`;
  const d = Math.floor(h / 24);
  return d === 1 ? "yesterday" : `${d} days ago`;
}
export const whenText = (d: string) => new Date(d).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });

/** Orders older than this many hours and still waiting on you are shown as late. */
export const LATE_HOURS = 48;
export const isLate = (o: OrderLike & { createdAt: string }, now = Date.now()) => ["paid", "placed", "packed"].includes(o.status) && !needsCodConfirm(o) && now - new Date(o.createdAt).getTime() > LATE_HOURS * 3_600_000;

export type Addr = { name: string; phone: string; line1: string; line2: string; city: string; state: string; pincode: string };
export const waLink = (phone: string) => `https://wa.me/${String(phone).replace(/\D/g, "").replace(/^(\d{10})$/, "91$1")}`;

/** Turns an activity-log line into a sentence a person would say. */
export function logText(action: string, detail: string): string {
  const a = action.toLowerCase();
  if (a === "status") { const m = /^(\w+) to (\w+)$/.exec(detail); return m ? `Status changed from ${statusLabel(m[1]).toLowerCase()} to ${statusLabel(m[2]).toLowerCase()}` : "Status changed"; }
  if (a === "ship") { const m = /^(\w+): (.+)$/.exec(detail); return `Shipment booked with ${m ? m[1] : "Delhivery"}${detail ? ` (tracking ${m ? m[2] : detail})` : ""}`; }
  if (a === "cancel shipment") return `Shipment cancelled${detail ? ` (${detail})` : ""}`;
  if (a === "refund") return `Refunded${detail ? ` ${detail}` : ""}`;
  if (a === "partial refund") return `Part refund${detail ? `: ${detail}` : ""}`;
  if (a === "cod confirmed") return "Confirmed with the customer";
  if (a === "cod unconfirmed") return "Marked as not confirmed";
  if (a === "note") return "Internal note updated";
  if (a === "address edit") return "Delivery address edited";
  if (a === "manual order") return "Order added by hand";
  if (a === "tracking") return `Tracking number set${detail ? ` (${detail})` : ""}`;
  return detail ? `${action[0] + action.slice(1).toLowerCase()}: ${detail}` : action[0] + action.slice(1).toLowerCase();
}
