// The 22° North email look. Pure (no server-only) so templates can also be exported as static files for Supabase.
// Rules: table layout, inline styles, web-safe serif stack, no images (nothing to block), light and dark friendly.
export const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
export const inr = (paise: number) => "₹" + (paise / 100).toLocaleString("en-IN", { maximumFractionDigits: 2 });

// Brand palette from the site (src/ui/tokens.css): paper-50, warm white, ink-900, ember-500/400, ember-600 (darkened for small text).
export const C = { bg: "#F9F4E8", card: "#FFFDF7", ink: "#241C17", mute: "#7A6C5F", line: "#E8DCC2", ember: "#E0A010", gold: "#FCB414", emberText: "#A84A0F" };
/** Brand colours from the site's product pages (TONES in ProductPage.tsx). Each email sits on one of them. */
export const THEMES = { indigo: "#283268", brown: "#5E4328", umber: "#3B2A20", clay: "#5B2F26", moss: "#3F4A38", night: "#241C17" } as const;
export type Theme = keyof typeof THEMES;
const SERIF = "Redmarsh,Georgia,'Times New Roman',serif";
const SANS = "transat,'Helvetica Neue',Helvetica,Arial,sans-serif";

// Gmail, Outlook and Yahoo ignore web fonts, so the wordmark and the known headlines are pre-rendered in Redmarsh
// (scripts/email-art.cjs). Each image is drawn at 3x and shown at its CSS size. Names in a headline stay live text.
import ART from "./email-art.json";
// Bump when the wordmark or headline PNGs are redrawn: mail clients and proxies cache images by URL.
const ART_V = 4;
const art = (s: Site, f: { file: string; w: number; h: number }, alt: string, style: string) => `<img src="${esc(s.url)}/email/${f.file}?v=${ART_V}" width="${f.w}" height="${f.h}" alt="${esc(alt)}" style="display:block;border:0;outline:none;max-width:100%;height:auto;${style}">`;

export type Site = { url: string; address?: string; phone?: string; business?: string; email?: string };
/** The address customers are told to write to. Set NEXT_PUBLIC_BIZ_EMAIL to a mailbox that really exists; until the domain is bought this default goes nowhere. */
export const helpEmail = (s: Site) => s.email || "hello@22north.in";

export const p = (s: string) => `<p style="margin:0 0 18px;text-align:center;font-family:${SANS};font-size:15px;line-height:1.8;color:#3B3029">${s}</p>`;
/** The opening line under the headline: short, centered, a touch larger. */
export const lede = (s: string) => `<p style="margin:0 0 28px;text-align:center;font-family:${SANS};font-size:17px;line-height:1.75;color:${C.ink}">${s}</p>`;
export const small = (s: string) => `<p style="margin:0 0 14px;text-align:center;font-family:${SANS};font-size:14px;line-height:1.6;color:${C.mute}">${s}</p>`;
export const label = (s: string) => `<p style="margin:0 0 6px;font-family:${SANS};font-size:11px;letter-spacing:.2em;text-transform:uppercase;color:${C.emberText}">${esc(s)}</p>`;
export const rule = `<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td style="height:1px;line-height:1px;font-size:1px;background:${C.line}">&nbsp;</td></tr></table>`;
export const gap = (n = 24) => `<div style="height:${n}px;line-height:${n}px;font-size:1px">&nbsp;</div>`;

export const button = (text: string, url: string) =>
  `<table role="presentation" cellpadding="0" cellspacing="0" align="center" style="margin:30px auto 14px"><tr><td style="background:${C.ink};border-radius:2px"><a href="${esc(url)}" style="display:inline-block;padding:18px 44px;font-family:${SANS};font-size:14px;font-weight:700;letter-spacing:.16em;text-transform:uppercase;color:${C.card};text-decoration:none">${esc(text)}</a></td></tr></table>`;

export const facts = (rows: [string, string][], tight = false) =>
  `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:6px 0 ${tight ? 0 : 22}px">${rows.map(([k, v]) => `<tr><td style="padding:9px 0;border-bottom:1px solid ${C.line};font-family:${SANS};font-size:11px;letter-spacing:.16em;text-transform:uppercase;color:${C.mute}">${esc(k)}</td><td style="padding:9px 0;border-bottom:1px solid ${C.line};text-align:right;font-family:${SANS};font-weight:700;font-size:15px;color:${C.ink}">${v}</td></tr>`).join("")}</table>`;

export type BagLine = { name: string; qty: number; option?: string; slug?: string; unitPaise?: number };
/** What a cart email knows about the bag. Everything but `lines` is optional, so plain lists still work. */
export type Bag = { lines: BagLine[]; freeAtPaise?: number; earnPaise?: number; restoreUrl?: string; lowStock?: string[] };
/** The same piece twice (same name and option) is one row with the quantities added. */
export const mergeLines = (rows: BagLine[]): BagLine[] => {
  const out: BagLine[] = [];
  for (const r of rows) { const m = out.find((x) => x.name === r.name && (x.option ?? "") === (r.option ?? "")); if (m) m.qty += r.qty; else out.push({ ...r }); }
  return out;
};
export const bagTotalPaise = (rows: BagLine[]) => rows.reduce((n, r) => n + (r.unitPaise ?? 0) * r.qty, 0);
/** One line of plain text per row, for the text version of a cart email. */
export const bagText = (rows: BagLine[]) => mergeLines(rows).map((l) => `${l.name}${l.option ? ` (${l.option})` : ""} x ${l.qty}${l.unitPaise ? ` - ${inr(l.unitPaise * l.qty)}` : ""}`).join("\n");

/** A list of things with a photo each (used by the cart reminders): photo and name link to the product, with the option, quantity and price. */
export const items = (s: Site, input: BagLine[], query = "") => {
  const rows = mergeLines(input);
  const total = bagTotalPaise(rows), priced = rows.length > 0 && rows.every((r) => r.unitPaise);
  const F = `font-family:${SANS}`;
  const body = rows.map((l, i) => {
    const t = thumb(s, l.name), slug = l.slug ?? SHOP[l.name], href = (slug ? `${s.url}/products/${slug}` : s.url) + query;
    const alt = `${l.name}${l.option ? `, ${l.option}` : ""}`;
    const name = `<a href="${esc(href)}" style="${F};font-weight:700;font-size:15px;color:${C.ink};text-decoration:none">${esc(l.name)}</a>`;
    const sub = [l.option, l.qty > 1 ? `Qty ${l.qty}` : ""].filter(Boolean).map((x) => esc(x!)).join(" &middot; ");
    return `<tr><td style="padding:12px 0;${i < rows.length - 1 || priced ? `border-bottom:1px solid ${C.line}` : ""}"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>${t ? `<td width="80" style="width:80px;padding-right:16px"><a href="${esc(href)}"><img src="${esc(t)}" width="64" height="64" alt="${esc(alt)}" style="display:block;width:64px;height:64px;border:0;border-radius:2px"></a></td>` : ""}<td valign="middle">${name}${sub ? `<br><span style="${F};font-size:13px;line-height:1.6;color:${C.mute}">${sub}</span>` : ""}</td>${l.unitPaise ? `<td valign="middle" align="right" style="padding-left:12px;${F};font-size:14px;color:${C.ink};white-space:nowrap">${inr(l.unitPaise * l.qty)}</td>` : ""}</tr></table></td></tr>`;
  }).join("");
  const sum = priced ? `<tr><td style="padding:12px 0 2px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td style="${F};font-size:11px;letter-spacing:.16em;text-transform:uppercase;color:${C.mute}">Subtotal</td><td align="right" style="${F};font-weight:700;font-size:15px;color:${C.ink}">${inr(total)}</td></tr></table></td></tr>` : "";
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0">${body}${sum}</table>`;
};
/** The truthful extras under a bag: how far from free shipping, and what the bag would earn. Empty when there is nothing true to say. */
export const bagNotes = (b: Bag) => {
  const total = bagTotalPaise(b.lines), out: string[] = [];
  if (b.freeAtPaise && total > 0) out.push(total >= b.freeAtPaise ? "Your bag ships free." : `${inr(b.freeAtPaise - total)} more and your bag ships free.`);
  if (b.earnPaise && b.earnPaise > 0) out.push(`This bag earns ${b.earnPaise / 100} North Rituals once it is delivered.`);
  for (const n of b.lowStock ?? []) out.push(n);
  return out.length ? `<p style="margin:14px 0 0;text-align:center;font-family:${SANS};font-size:13px;line-height:1.7;color:${C.emberText}">${out.map(esc).join("<br>")}</p>` : "";
};

// ---- Designed blocks -------------------------------------------------------------------------------------------
const SHOP: Record<string, string> = { "Stone Candle": "stone-candle", "Morning Sandal": "morning-sandal", "Temple Dhoop": "temple-dhoop", "Cone Dhoop": "cone-dhoop", "Clay Vessel": "clay-vessel", "Terracotta Jar": "terracotta-jar" };
const dot = (on: boolean) => `<td width="12" height="12" style="width:12px;height:12px;font-size:0;line-height:0;border-radius:50%;background:${on ? C.ember : C.card};border:2px solid ${on ? C.ember : C.line}">&nbsp;</td>`;
const seg = (on: boolean, show: boolean) => `<td valign="middle" style="padding:0;font-size:0;line-height:0"><div style="height:2px;line-height:2px;font-size:0;background:${show ? (on ? C.ember : C.line) : "transparent"}">&nbsp;</div></td>`;
/** Four-step progress: Ordered, Packed, Shipped, Delivered. `at` is the index of the current step (0 to 3). */
export const steps = (at: number) => {
  const names = ["Ordered", "Packed", "Shipped", "Delivered"];
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:6px 0 30px"><tr>${names.map((n, i) => `<td width="25%" align="center" style="padding:0"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>${seg(i <= at, i > 0)}${dot(i <= at)}${seg(i < at, i < 3)}</tr></table><p style="margin:10px 0 0;font-family:${SANS};font-size:11px;letter-spacing:.14em;text-transform:uppercase;color:${i <= at ? C.ink : C.mute}">${n}</p></td>`).join("")}</tr></table>`;
};
/** The order itself, set in a soft panel like a slip of paper. */
export const slip = (inner: string) => `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 26px;background:#F9F4E8;border:1px solid ${C.line}"><tr><td style="padding:8px 22px 18px">${inner}</td></tr></table>`;
/** Short facts side by side, each under a fine rule. */
export const meta = (rows: [string, string][]) => `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 26px"><tr>${rows.map(([k, v], i) => `<td width="${Math.floor(100 / rows.length)}%" valign="top" style="padding:14px ${i < rows.length - 1 ? 14 : 0}px 0 0;border-top:1px solid ${C.ink}"><p style="margin:0 0 4px;font-family:${SANS};font-size:11px;letter-spacing:.2em;text-transform:uppercase;color:${C.mute}">${esc(k)}</p><p style="margin:0;font-family:${SANS};font-weight:700;font-size:15px;line-height:1.35;color:${C.ink};word-break:break-word">${v}</p></td>`).join("")}</tr></table>`;
/** A warm call-out, used for North Rituals. */
export const panel = (title: string, text: string) => `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 8px;background:${C.gold}"><tr><td style="padding:16px 20px"><p style="margin:0 0 4px;font-family:${SANS};font-weight:700;font-size:16px;color:${C.ink}">${title}</p><p style="margin:0;font-family:${SANS};font-size:14px;line-height:1.6;color:${C.ink}">${text}</p></td></tr></table>`;
/** Three pieces to look at next, skipping anything already in the order. */
export const shopStrip = (s: Site, heading: string, skip: string[] = []) => {
  const picks = Object.keys(SHOP).filter((n) => !skip.includes(n) && thumb(s, n)).slice(0, 3);
  if (!picks.length) return "";
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:34px 0 0"><tr><td style="padding:22px 0 14px;border-top:1px solid ${C.line}" align="center"><p style="margin:0;font-family:${SANS};font-size:11px;letter-spacing:.22em;text-transform:uppercase;color:${C.emberText}">${esc(heading)}</p></td></tr></table><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>${picks.map((n, i) => `<td width="33%" valign="top" align="center" style="padding:0 ${i < picks.length - 1 ? 6 : 0}px 0 ${i > 0 ? 6 : 0}px"><a href="${esc(s.url)}/products/${SHOP[n]}" style="text-decoration:none"><img src="${esc(thumb(s, n)!)}" width="170" height="150" alt="${esc(n)}" style="display:block;width:100%;height:150px;object-fit:cover;border:0;border-radius:2px"><p style="margin:10px 0 0;font-family:${SANS};font-weight:700;font-size:16px;color:${C.ink}">${esc(n)}</p></a></td>`).join("")}</tr></table>`;
};

const SLUGS: Record<string, string> = { "Stone Candle": "stone-candle", "Morning Sandal": "morning-sandal", "Temple Dhoop": "temple-dhoop", "Cone Dhoop": "cone-dhoop", "Clay Vessel": "clay-vessel", "Terracotta Jar": "terracotta-jar" };
// Products added in the admin have no pre-made email photo; they use their cart photo (the site is the base for relative paths).
const ADDED = new Map<string, string>();
export const registerPhotos = (items: { name: string; cartImg: string }[]) => { for (const d of items) ADDED.set(d.name, d.cartImg); };
export const thumb = (s: Site, name: string) => (SLUGS[name] ? `${s.url}/email/${SLUGS[name]}.jpg` : ADDED.has(name) ? (ADDED.get(name)!.startsWith("http") ? ADDED.get(name)! : s.url + ADDED.get(name)) : null);
export const photo = (s: Site, file: string, alt: string) => `<img src="${esc(s.url)}/email/${file}.jpg" width="600" alt="${esc(alt)}" style="display:block;width:100%;max-width:600px;height:auto;border:0;outline:none">`;

export type OrderLike = { id: string; method: "online" | "cod"; totalPaise: number; subtotalPaise: number; shippingPaise: number; codFeePaise: number; discountPaise?: number; couponCode?: string; lines: { name: string; option?: string; qty: number; unitPaise: number }[] };
export function receipt(o: OrderLike, s?: Site) {
  const row = (l: string, r: string, strong = false) => `<tr><td style="padding:${strong ? "14px 0 0" : "7px 0"};${strong ? `border-top:1px solid ${C.ink};` : ""}font-family:${SANS};font-size:${strong ? 16 : 14}px;font-weight:${strong ? 700 : 400};color:${strong ? C.ink : C.mute}">${l}</td><td style="padding:${strong ? "14px 0 0" : "7px 0"};${strong ? `border-top:1px solid ${C.ink};` : ""}text-align:right;font-family:${SANS};font-size:${strong ? 16 : 14}px;font-weight:${strong ? 700 : 400};color:${C.ink}">${r}</td></tr>`;
  const items = o.lines.map((l) => { const t = s && thumb(s, l.name); return `<tr><td width="100%" style="padding:14px 0;width:100%;border-bottom:1px solid ${C.line}">${t ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td width="68" style="width:68px;padding-right:12px;vertical-align:middle"><img src="${esc(t)}" width="56" height="56" alt="${esc(l.name + (l.option ? ", " + l.option : ""))}" style="display:block;width:56px;height:56px;border:0;border-radius:2px"></td><td width="100%" style="width:100%;vertical-align:middle">` : ""}<span style="font-family:${SANS};font-weight:700;font-size:15px;color:${C.ink}">${esc(l.name)}</span><br><span style="font-family:${SANS};font-size:13px;color:${C.mute}">${l.option ? esc(l.option) + " · " : ""}<span style="white-space:nowrap">Qty ${l.qty}</span></span>${t ? "</td></tr></table>" : ""}</td><td style="padding:14px 0;border-bottom:1px solid ${C.line};text-align:right;vertical-align:middle;white-space:nowrap;padding-left:12px;font-family:${SANS};font-weight:700;font-size:15px;color:${C.ink}">${inr(l.unitPaise * l.qty)}</td></tr>`; }).join("");
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:8px 0 8px">${items}${row("Subtotal", inr(o.subtotalPaise))}${o.discountPaise ? row(`Discount${o.couponCode ? ` (${esc(o.couponCode)})` : ""}`, "-" + inr(o.discountPaise)) : ""}${row("Delivery", o.shippingPaise ? inr(o.shippingPaise) : "Complimentary")}${o.codFeePaise ? row("Cash on delivery fee", inr(o.codFeePaise)) : ""}${row(o.method === "cod" ? "Total, due on delivery" : "Total paid", inr(o.totalPaise), true)}</table>`;
}
export const receiptText = (o: OrderLike) => o.lines.map((l) => `${l.name}${l.option ? ` (${l.option})` : ""} x ${l.qty}   ${inr(l.unitPaise * l.qty)}`).join("\n") + `${o.discountPaise ? `\nDiscount: -${inr(o.discountPaise)}` : ""}\nDelivery: ${o.shippingPaise ? inr(o.shippingPaise) : "Complimentary"}${o.codFeePaise ? `\nCash on delivery fee: ${inr(o.codFeePaise)}` : ""}\nTotal: ${inr(o.totalPaise)}`;

export function layout(s: Site, o: { preheader: string; title: string; body: string; eyebrow?: string; hero?: { file: string; alt: string }; theme?: Theme }) {
  const T = THEMES[o.theme ?? "night"];
  const flink = (t: string, path: string) => `<a href="${esc(s.url)}${path}" style="display:inline-block;padding:0 9px;white-space:nowrap;color:#F3E9D6;text-decoration:none">${t}</a>`;
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light only"><meta name="supported-color-schemes" content="light only"><title>${esc(o.title)}</title><link rel="stylesheet" href="https://use.typekit.net/brp3vul.css"><style>:root{color-scheme:light only}@font-face{font-family:Redmarsh;src:url(${esc(s.url)}/assets/redmarsh.otf) format('opentype');font-weight:400}@media(max-width:620px){.pad{padding:32px 22px 28px!important}h1{font-size:30px!important}}</style></head>
<body style="margin:0;padding:0;background:${T};-webkit-text-size-adjust:100%">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent">${esc(o.preheader)}${"&nbsp;&zwnj;".repeat(40)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${T}"><tr><td align="center" style="padding:36px 14px">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="width:100%;max-width:600px">
<tr><td align="center" style="padding:6px 0 26px"><a href="${esc(s.url)}" style="font-family:${SERIF};font-size:26px;letter-spacing:.32em;text-transform:uppercase;color:${C.bg};text-decoration:none">${art(s, ART.wordmark, "22° North", `margin:0 auto;font-family:${SERIF};font-size:26px;letter-spacing:.32em;text-transform:uppercase;color:${C.bg}`)}</a></td></tr>
<tr><td style="background:${C.card};padding:0">
${o.hero ? photo(s, o.hero.file, o.hero.alt) : ""}<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td style="height:3px;line-height:3px;font-size:1px;background:${C.gold}">&nbsp;</td></tr></table>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td style="padding:44px 44px 40px" class="pad">
${o.eyebrow ? `<p style="margin:0 0 14px;text-align:center;font-family:${SANS};font-size:11px;letter-spacing:.26em;text-transform:uppercase;color:${C.emberText}">${esc(o.eyebrow)}</p>` : ""}<h1 style="margin:0 0 22px;text-align:center;font-family:${SERIF};font-weight:400;font-size:36px;line-height:1.15;color:${C.ink}">${(ART.titles as Record<string, { file: string; w: number; h: number }>)[o.title] ? art(s, (ART.titles as Record<string, { file: string; w: number; h: number }>)[o.title], o.title, `margin:0 auto;font-family:${SERIF};font-size:36px;line-height:1.15;color:${C.ink}`) : esc(o.title)}</h1>
<table role="presentation" align="center" cellpadding="0" cellspacing="0" style="margin:0 auto 26px"><tr><td width="36" style="width:36px;height:1px;line-height:1px;font-size:1px;background:${C.ember}">&nbsp;</td></tr></table>
${o.body}
${gap(30)}${rule}${gap(18)}
${small(`Questions? Reply to this email or write to <a href="mailto:${esc(helpEmail(s))}" style="color:${C.ink}">${esc(helpEmail(s))}</a>${s.phone ? ` or call ${esc(s.phone)}` : ""}.`)}
</td></tr></table></td></tr>
<tr><td style="background:${T};padding:30px 28px 26px" align="center">
<p style="margin:0 0 14px;font-family:${SANS};font-weight:400;font-size:13px;letter-spacing:.24em;text-transform:uppercase;color:${C.gold}">Made by hand in India.</p>
<p style="margin:0 0 16px;font-family:${SANS};font-size:13px;letter-spacing:.06em;line-height:1.9;color:#F3E9D6">${flink("Shop", "/collections")} ${flink("Track an order", "/track")} ${flink("Shipping &amp; returns", "/shipping-and-returns")} ${flink("Privacy", "/privacy-policy")} ${flink("Terms", "/terms")}</p>
<p style="margin:0;font-family:${SANS};font-size:13px;line-height:1.7;color:#E6DCC8">${esc(s.business ?? "22° North")}${s.address ? `<br>${esc(s.address)}` : ""}<br>You are receiving this because of an account, order or request at 22north.in.</p></td></tr>
</table></td></tr></table>

</body></html>`;
}
