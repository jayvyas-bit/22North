// Turns order rows into one profile per customer. Pure, so it is unit-tested. Money is integer paise.
export type OrderRow = { email: string; status: string; method: string; totalPaise: number; createdAt: string; name?: string | null; phone?: string | null; city?: string | null; state?: string | null; whatsapp?: boolean | null };
export type Meta = { tags: string[]; note: string };
export type Segment = "new" | "repeat" | "vip" | "at_risk";
export type Customer = {
  email: string; name: string; phone: string; city: string; state: string;
  orders: number; sales: number; spentPaise: number; avgPaise: number; cod: number; online: number; returns: number;
  first: string; last: string; whatsapp: boolean; segment: Segment; tags: string[]; note: string;
};
export const SALE = ["placed", "paid", "packed", "shipped", "delivered"]; // orders that count as sales
const DAY = 86_400_000;
export const AT_RISK_DAYS = 90;

/** VIP: 3 or more sales, or in the top tenth by spend (only once there are at least 10 buyers). At risk: 2+ sales but nothing for 90 days. */
export function segmentOf(c: { sales: number; spentPaise: number; last: string }, vipSpendPaise: number, now: number): Segment {
  if (c.sales >= 3 || (vipSpendPaise > 0 && c.spentPaise >= vipSpendPaise)) return "vip";
  if (c.sales >= 2 && now - new Date(c.last).getTime() > AT_RISK_DAYS * DAY) return "at_risk";
  if (c.sales >= 2) return "repeat";
  return "new";
}

export function vipThreshold(spends: number[]): number {
  const s = spends.filter((x) => x > 0).sort((a, b) => b - a);
  if (s.length < 10) return 0;
  return s[Math.ceil(s.length / 10) - 1];
}

export function buildCustomers(rows: OrderRow[], returns: Record<string, number> = {}, meta: Record<string, Meta> = {}, now = Date.now()): Customer[] {
  const m = new Map<string, Customer & { _t: string }>();
  for (const o of [...rows].sort((a, b) => (a.createdAt < b.createdAt ? -1 : 1))) { // oldest first, so the latest order wins for name and place
    if (o.status === "awaiting_payment" || !o.email) continue;
    const k = o.email.trim().toLowerCase();
    const c = m.get(k) ?? { email: k, name: "", phone: "", city: "", state: "", orders: 0, sales: 0, spentPaise: 0, avgPaise: 0, cod: 0, online: 0, returns: 0, first: o.createdAt, last: o.createdAt, whatsapp: false, segment: "new" as Segment, tags: [], note: "", _t: "" };
    c.orders++;
    if (o.method === "cod") c.cod++; else c.online++;
    if (SALE.includes(o.status)) { c.sales++; c.spentPaise += o.totalPaise; c.last = o.createdAt; }
    if (o.createdAt < c.first) c.first = o.createdAt;
    if (o.createdAt > c._t) c._t = o.createdAt;
    if (o.name) c.name = o.name;
    if (o.phone) c.phone = o.phone;
    if (o.city) c.city = o.city;
    if (o.state) c.state = o.state;
    if (o.whatsapp) c.whatsapp = true;
    m.set(k, c);
  }
  const list = [...m.values()];
  const vip = vipThreshold(list.map((c) => c.spentPaise));
  return list.map(({ _t, ...c }) => {
    if (!c.sales) c.last = _t || c.last; // only cancelled orders: show the last attempt
    const mm = meta[c.email];
    return { ...c, avgPaise: c.sales ? Math.round(c.spentPaise / c.sales) : 0, returns: returns[c.email] ?? 0, tags: mm?.tags ?? [], note: mm?.note ?? "", segment: segmentOf(c, vip, now) };
  }).sort((a, b) => b.spentPaise - a.spentPaise);
}

export type Filter = { q?: string; segment?: Segment | "all"; whatsappOnly?: boolean; tag?: string };
export function filterCustomers(list: Customer[], f: Filter): Customer[] {
  const q = (f.q ?? "").trim().toLowerCase(), digits = q.replace(/\D/g, "");
  return list.filter((c) =>
    (!f.segment || f.segment === "all" || c.segment === f.segment) &&
    (!f.whatsappOnly || c.whatsapp) &&
    (!f.tag || c.tags.includes(f.tag)) &&
    (!q || c.email.includes(q) || c.name.toLowerCase().includes(q) || (digits.length >= 3 && c.phone.replace(/\D/g, "").includes(digits)) || c.tags.some((t) => t.toLowerCase().includes(q))));
}

export const cleanTags = (t: string[]) => [...new Set(t.map((x) => x.trim().replace(/\s+/g, " ").slice(0, 24)).filter(Boolean))].slice(0, 10);
