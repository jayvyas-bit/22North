// Ready-made replies for the Messages inbox. Plain text with {placeholders} that are filled from the customer's message.
// The return window below matches the Shipping and returns page (7 days of delivery); update both together.
export type Reply = { key: string; label: string; body: string };
export const REPLIES: Reply[] = [
  { key: "where", label: "Where is my order?", body: "Hi {name},\n\nThank you for writing. You can follow your parcel on the Track page of our website with your order number{order} and the email you ordered with. If it has been dispatched you will also have an email with the tracking number.\n\nIf the tracking has not moved for 3 days, write back and we will chase the courier for you.\n\nWarm regards,\n22° North" },
  { key: "returns", label: "Return policy", body: "Hi {name},\n\nThank you for asking. If something is damaged, wrong or not as described, write to us within 7 days of delivery with your order number{order} and a photo, and we will replace it or refund you.\n\nWarm regards,\n22° North" },
  { key: "cod", label: "Confirm cash on delivery", body: "Hi {name},\n\nThank you for your order{order}. Before we send it, please reply YES to confirm the address and that you will pay the courier on delivery.\n\nWarm regards,\n22° North" },
  { key: "stock", label: "Back in stock", body: "Hi {name},\n\nThank you for your interest. We will email you the moment it is back in stock if you add your email to the waitlist on the product page.\n\nWarm regards,\n22° North" },
  { key: "thanks", label: "Thank you", body: "Hi {name},\n\nThank you so much for your kind words. It means a great deal to a small studio. If you have a minute, a review on the product page helps others find us.\n\nWarm regards,\n22° North" },
];

/** Fills {name} (first name) and {order} (" 22N-XXXXXXXX" taken from the message, or nothing). Unknown placeholders are left out, never shown raw. */
export function fillReply(body: string, m: { name: string; message: string }): string {
  const order = /22N-[0-9A-F]{8}/i.exec(m.message)?.[0].toUpperCase();
  const vars: Record<string, string> = { name: m.name.trim().split(/\s+/)[0] || "there", order: order ? ` (${order})` : "" };
  return body.replace(/\{(\w+)\}/g, (_, k: string) => vars[k] ?? "");
}
