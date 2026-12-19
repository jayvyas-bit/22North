// Pure rules for what an admin may do to an order, shared by the routes and tests. No imports: safe anywhere.

export type Flow = "awaiting_payment" | "placed" | "paid" | "packed" | "shipped" | "delivered" | "cancelled" | "refunded";

// Where an order may be moved by hand. Cancelled and refunded are final (cancelling already put the stock back,
// so reopening would sell stock twice). A courier scan can still move paid/packed -> shipped -> delivered.
const NEXT: Record<Flow, readonly Flow[]> = {
  awaiting_payment: ["paid", "cancelled"],
  placed: ["paid", "packed", "shipped", "delivered", "cancelled"],
  paid: ["packed", "shipped", "delivered", "cancelled", "refunded"],
  packed: ["paid", "shipped", "delivered", "cancelled", "refunded"],
  shipped: ["packed", "delivered", "cancelled", "refunded"],
  delivered: ["shipped", "refunded"],
  cancelled: ["refunded"],
  refunded: [],
};
export const canMove = (from: string, to: string): boolean => from === to || (NEXT[from as Flow]?.includes(to as Flow) ?? false);

/** Money still refundable on an order: paid total minus what is already refunded. Never negative. */
export const refundRoom = (totalPaise: number, refundedPaise: number) => Math.max(0, Math.round(totalPaise) - Math.round(refundedPaise));

/** A courier booking in progress is stored in the tracking field as "pending:<ms>:<random>" so a second click or a second admin cannot book again. */
export const CLAIM_TTL_MS = 2 * 60_000;
export const makeClaim = (now = Date.now(), rand = Math.random().toString(36).slice(2, 8)) => `pending:${now}:${rand}`;
export const isClaim = (ref: string | null | undefined): boolean => typeof ref === "string" && ref.startsWith("pending:");
export const claimStale = (ref: string, now = Date.now(), ttl = CLAIM_TTL_MS): boolean => { const t = Number(ref.split(":")[1]); return !Number.isFinite(t) || now - t > ttl; };
/** A real tracking number: set, and not just a booking in progress. */
export const hasAwb = (ref: string | null | undefined): boolean => !!ref && !isClaim(ref);

/** Low-stock line: at or below this many left. LOW_STOCK_AT in the environment overrides the default of 5. */
export const lowStockAt = (env: string | undefined = process.env.LOW_STOCK_AT): number => { const n = Math.floor(Number(env)); return Number.isFinite(n) && n >= 1 && n <= 1000 ? n : 5; };
export const stockLevel = (onHand: number | null, at: number): "untracked" | "out" | "low" | "ok" => (onHand === null ? "untracked" : onHand <= 0 ? "out" : onHand <= at ? "low" : "ok");
