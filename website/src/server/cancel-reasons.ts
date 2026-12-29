/**
 * Why the shop cancelled or refunded an order, as the shop picks it. Each reason carries the one calm sentence the customer reads.
 * No reason picked means no sentence: the email never guesses. There is deliberately no "suspected fraud" reason, because the
 * customer must never be told how the COD checks work.
 */
export const REASONS = {
  stock: { label: "A piece sold out", line: "One of the pieces sold out before we could pack it." },
  unconfirmed: { label: "Could not confirm by phone (cash on delivery)", line: "We could not confirm this order with you by phone." },
  pincode: { label: "We cannot deliver to that pincode", line: "We are not able to deliver to your pincode yet." },
  asked: { label: "The customer asked us to", line: "As you asked, we have cancelled it." },
} as const;
export type Reason = keyof typeof REASONS;
export const REASON_CODES = Object.keys(REASONS) as [Reason, ...Reason[]];
export const reasonLine = (r?: Reason | null): string => (r && REASONS[r] ? REASONS[r].line : "");
