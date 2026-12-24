// Pure helpers for email results: link tagging, campaign names, and the numbers (visits, orders, revenue, ROI). No database here.
export const CAMPAIGN = /^[a-z0-9-]{1,40}$/;
export const ATTRIBUTION_DAYS = 7;

/** Every email the shop sends to a customer, by campaign name, with the words the owner reads. */
export const CAMPAIGNS: Record<string, string> = {
  "order-confirmed": "Order confirmation", "order-shipped": "Shipped", "out-for-delivery": "Out for delivery", "order-delivered": "Delivered",
  "delivery-problem": "Delivery problem", "address-request": "Address check", "order-cancelled": "Cancelled", "order-refunded": "Refunded",
  "cart-reminder": "Bag reminder", "cart-reminder-2": "Bag reminder, second", "review-request": "Review request", "refill": "Refill reminder",
  "winback": "Win-back", "rituals-expiring": "Rituals expiring", "back-in-stock": "Back in stock",
};
/** Emails that are a conversation with the shop (order updates). They are counted, but are not sales emails, so ROI is only shown for the rest. */
export const SALES = new Set(["cart-reminder", "cart-reminder-2", "review-request", "refill", "winback", "rituals-expiring", "back-in-stock"]);

export const utmQuery = (campaign: string) => `utm_source=22north&utm_medium=email&utm_campaign=${campaign}`;

/** Adds the campaign tags to every link back to the shop in an email (html and plain text). Skips links that are already tagged and the one-click API links (unsubscribe, sign-in). */
export function tagLinks(body: string, siteUrl: string, campaign: string): string {
  if (!CAMPAIGN.test(campaign)) return body;
  const base = siteUrl.replace(/\/$/, "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return body.replace(new RegExp(`${base}(/[^\\s"'<>)]*)?`, "g"), (url, path: string | undefined) => {
    if (/utm_|\/api\//.test(url)) return url;
    const hash = url.indexOf("#"), core = hash < 0 ? url : url.slice(0, hash), tail = hash < 0 ? "" : url.slice(hash);
    return core + (path && core.includes("?") ? "&" : "?") + utmQuery(campaign) + tail;
  });
}

export type Row = { campaign: string; label: string; sent: number; visits: number; orders: number; revenuePaise: number; costPaise: number; sales: boolean };
export type Totals = { sent: number; visits: number; orders: number; revenuePaise: number; costPaise: number };
export type Counted = { sent: Record<string, number>; visits: Record<string, number>; orders: Record<string, { n: number; paise: number }> };

/** One row per campaign that sent anything or brought anything back, biggest revenue first. Cost is what sending cost (per email), nothing else. */
export function summarize(c: Counted, costPerEmailPaise: number): { rows: Row[]; total: Totals; salesTotal: Totals } {
  const names = new Set([...Object.keys(c.sent), ...Object.keys(c.visits), ...Object.keys(c.orders)]);
  const rows: Row[] = [...names].map((campaign) => {
    const sent = c.sent[campaign] ?? 0;
    return { campaign, label: CAMPAIGNS[campaign] ?? campaign, sent, visits: c.visits[campaign] ?? 0, orders: c.orders[campaign]?.n ?? 0, revenuePaise: c.orders[campaign]?.paise ?? 0, costPaise: Math.round(sent * costPerEmailPaise), sales: SALES.has(campaign) };
  }).sort((a, b) => b.revenuePaise - a.revenuePaise || b.sent - a.sent);
  const add = (rs: Row[]): Totals => rs.reduce((t, r) => ({ sent: t.sent + r.sent, visits: t.visits + r.visits, orders: t.orders + r.orders, revenuePaise: t.revenuePaise + r.revenuePaise, costPaise: t.costPaise + r.costPaise }), { sent: 0, visits: 0, orders: 0, revenuePaise: 0, costPaise: 0 });
  return { rows, total: add(rows), salesTotal: add(rows.filter((r) => r.sales)) };
}
/** Revenue for every rupee spent sending, as "x times". Null when nothing was spent or sent (no honest number). */
export const roi = (revenuePaise: number, costPaise: number): number | null => (costPaise > 0 ? revenuePaise / costPaise : null);
