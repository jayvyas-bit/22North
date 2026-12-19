// One plain-language message for an admin API answer. The server sends a ready sentence in `message`; this only covers the older codes and network trouble.
const KNOWN: Record<string, string> = {
  forbidden: "You do not have permission for that.", owner_only: "Only the owner can do that.", over_refund_limit: "That is more than you are allowed to refund. Ask the owner.",
  rate_limited: "Too many actions too quickly. Wait a minute and try again.", mfa_required: "Sign in again with your authenticator code.", invalid: "Please check the fields.",
  refund_first: "This order is paid. Use Refund, which also puts the stock back.", out_of_stock: "One of those is out of stock. Check Inventory.",
};
export const plainError = (r: { status?: number; data?: any }, fallback = "That did not work."): string => {
  const d = r.data ?? {};
  if (typeof d.message === "string" && d.message) return d.message;
  if (d.error && KNOWN[d.error]) return KNOWN[d.error];
  if (r.status === 0 || r.status === undefined) return "Could not reach the server. Check your connection and try again. If you just clicked, check the order before repeating.";
  if (r.status && r.status >= 500) return "The server had a problem. Check the order before trying again.";
  return fallback;
};
