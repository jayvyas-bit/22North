// The 22° North email look. Pure (no server-only) so templates can also be exported as static files for Supabase.
// Rules: table layout, inline styles, web-safe serif stack, no images (nothing to block), light and dark friendly.
export const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
export const inr = (paise: number) => "₹" + (paise / 100).toLocaleString("en-IN", { maximumFractionDigits: 2 });

export const C = { bg: "#EFE6D3", card: "#FBF7EE", ink: "#241C17", mute: "#7A6C5F", line: "#DDD0B8", ember: "#B8731C" };
const SERIF = "Redmarsh,Georgia,'Times New Roman',serif";
const SANS = "transat,'Helvetica Neue',Helvetica,Arial,sans-serif";

// Gmail, Outlook and Yahoo ignore web fonts, so the wordmark and the known headlines are pre-rendered in Redmarsh
// (scripts/email-art.cjs). Each image is drawn at 3x and shown at its CSS size. Names in a headline stay live text.
import ART from "./email-art.json";
const art = (s: Site, f: { file: string; w: number; h: number }, alt: string, style: string) => `<img src="${esc(s.url)}/email/${f.file}" width="${f.w}" height="${f.h}" alt="${esc(alt)}" style="display:block;border:0;outline:none;max-width:100%;height:auto;${style}">`;

export type Site = { url: string; address?: string; phone?: string; business?: string };

export const p = (s: string) => `<p style="margin:0 0 18px;font-family:${SERIF};font-size:18px;line-height:1.65;color:${C.ink}">${s}</p>`;
export const small = (s: string) => `<p style="margin:0 0 14px;font-family:${SANS};font-size:13px;line-height:1.6;color:${C.mute}">${s}</p>`;
export const label = (s: string) => `<p style="margin:0 0 6px;font-family:${SANS};font-size:11px;letter-spacing:.2em;text-transform:uppercase;color:${C.ember}">${esc(s)}</p>`;
export const rule = `<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td style="height:1px;line-height:1px;font-size:1px;background:${C.line}">&nbsp;</td></tr></table>`;
export const gap = (n = 24) => `<div style="height:${n}px;line-height:${n}px;font-size:1px">&nbsp;</div>`;

export const button = (text: string, url: string) =>
  `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:28px 0 8px"><tr><td style="background:${C.ink};border-radius:2px"><a href="${esc(url)}" style="display:inline-block;padding:16px 36px;font-family:${SANS};font-size:12px;letter-spacing:.22em;text-transform:uppercase;color:${C.card};text-decoration:none">${esc(text)}</a></td></tr></table>`;

export const facts = (rows: [string, string][]) =>
  `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:6px 0 22px">${rows.map(([k, v]) => `<tr><td style="padding:9px 0;border-bottom:1px solid ${C.line};font-family:${SANS};font-size:11px;letter-spacing:.16em;text-transform:uppercase;color:${C.mute}">${esc(k)}</td><td style="padding:9px 0;border-bottom:1px solid ${C.line};text-align:right;font-family:${SERIF};font-size:17px;color:${C.ink}">${v}</td></tr>`).join("")}</table>`;

const SLUGS: Record<string, string> = { "Stone Candle": "stone-candle", "Morning Sandal": "morning-sandal", "Temple Dhoop": "temple-dhoop", "Cone Dhoop": "cone-dhoop", "Clay Vessel": "clay-vessel", "Terracotta Jar": "terracotta-jar" };
// Products added in the admin have no pre-made email photo; they use their cart photo (the site is the base for relative paths).
const ADDED = new Map<string, string>();
export const registerPhotos = (items: { name: string; cartImg: string }[]) => { for (const d of items) ADDED.set(d.name, d.cartImg); };
export const thumb = (s: Site, name: string) => (SLUGS[name] ? `${s.url}/email/${SLUGS[name]}.jpg` : ADDED.has(name) ? (ADDED.get(name)!.startsWith("http") ? ADDED.get(name)! : s.url + ADDED.get(name)) : null);
export const photo = (s: Site, file: string, alt: string) => `<img src="${esc(s.url)}/email/${file}.jpg" width="600" alt="${esc(alt)}" style="display:block;width:100%;max-width:600px;height:auto;border:0;outline:none">`;

export type OrderLike = { id: string; method: "online" | "cod"; totalPaise: number; subtotalPaise: number; shippingPaise: number; codFeePaise: number; discountPaise?: number; couponCode?: string; lines: { name: string; option?: string; qty: number; unitPaise: number }[] };
export function receipt(o: OrderLike, s?: Site) {
  const row = (l: string, r: string, strong = false) => `<tr><td style="padding:${strong ? "14px 0 0" : "7px 0"};${strong ? `border-top:1px solid ${C.ink};` : ""}font-family:${strong ? SERIF : SANS};font-size:${strong ? 19 : 14}px;color:${strong ? C.ink : C.mute}">${l}</td><td style="padding:${strong ? "14px 0 0" : "7px 0"};${strong ? `border-top:1px solid ${C.ink};` : ""}text-align:right;font-family:${strong ? SERIF : SANS};font-size:${strong ? 19 : 14}px;color:${C.ink}">${r}</td></tr>`;
  const items = o.lines.map((l) => { const t = s && thumb(s, l.name); return `<tr><td style="padding:14px 0;border-bottom:1px solid ${C.line}">${t ? `<table role="presentation" cellpadding="0" cellspacing="0"><tr><td style="padding-right:16px;vertical-align:middle"><img src="${esc(t)}" width="72" height="72" alt="" style="display:block;width:72px;height:72px;border:0;border-radius:2px"></td><td style="vertical-align:middle">` : ""}<span style="font-family:${SERIF};font-size:18px;color:${C.ink}">${esc(l.name)}</span><br><span style="font-family:${SANS};font-size:12px;color:${C.mute}">${l.option ? esc(l.option) + " · " : ""}Qty ${l.qty}</span>${t ? "</td></tr></table>" : ""}</td><td style="padding:14px 0;border-bottom:1px solid ${C.line};text-align:right;vertical-align:middle;font-family:${SERIF};font-size:18px;color:${C.ink}">${inr(l.unitPaise * l.qty)}</td></tr>`; }).join("");
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:8px 0 8px">${items}${row("Subtotal", inr(o.subtotalPaise))}${o.discountPaise ? row(`Discount${o.couponCode ? ` (${esc(o.couponCode)})` : ""}`, "-" + inr(o.discountPaise)) : ""}${row("Delivery", o.shippingPaise ? inr(o.shippingPaise) : "Complimentary")}${o.codFeePaise ? row("Pay on delivery fee", inr(o.codFeePaise)) : ""}${row(o.method === "cod" ? "Total, due on delivery" : "Total paid", inr(o.totalPaise), true)}</table>`;
}
export const receiptText = (o: OrderLike) => o.lines.map((l) => `${l.name}${l.option ? ` (${l.option})` : ""} x ${l.qty}   ${inr(l.unitPaise * l.qty)}`).join("\n") + `${o.discountPaise ? `\nDiscount: -${inr(o.discountPaise)}` : ""}\nDelivery: ${o.shippingPaise ? inr(o.shippingPaise) : "Complimentary"}${o.codFeePaise ? `\nPay on delivery fee: ${inr(o.codFeePaise)}` : ""}\nTotal: ${inr(o.totalPaise)}`;

export function layout(s: Site, o: { preheader: string; title: string; body: string; hero?: { file: string; alt: string } }) {
  const link = (t: string, path: string) => `<a href="${esc(s.url)}${path}" style="color:${C.mute};text-decoration:underline">${t}</a>`;
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><meta name="supported-color-schemes" content="light"><title>${esc(o.title)}</title><link rel="stylesheet" href="https://use.typekit.net/brp3vul.css"><style>@font-face{font-family:Redmarsh;src:url(${esc(s.url)}/assets/redmarsh.otf) format('opentype');font-weight:400}@media(max-width:620px){.pad{padding:32px 22px 28px!important}h1{font-size:30px!important}}</style></head>
<body style="margin:0;padding:0;background:${C.bg};-webkit-text-size-adjust:100%">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent">${esc(o.preheader)}${"&nbsp;&zwnj;".repeat(40)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${C.bg}"><tr><td align="center" style="padding:36px 14px">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="width:100%;max-width:600px">
<tr><td align="center" style="padding:6px 0 26px"><a href="${esc(s.url)}" style="font-family:${SERIF};font-size:26px;letter-spacing:.32em;text-transform:uppercase;color:${C.ink};text-decoration:none">${art(s, ART.wordmark, "22° North", `margin:0 auto;font-family:${SERIF};font-size:26px;letter-spacing:.32em;text-transform:uppercase;color:${C.ink}`)}</a></td></tr>
<tr><td style="background:${C.card};border:1px solid ${C.line};padding:0">
${o.hero ? photo(s, o.hero.file, o.hero.alt) : ""}<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td style="height:3px;line-height:3px;font-size:1px;background:${C.ember}">&nbsp;</td></tr></table>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td style="padding:44px 44px 40px" class="pad">
<h1 style="margin:0 0 24px;font-family:${SERIF};font-weight:400;font-size:36px;line-height:1.15;color:${C.ink}">${(ART.titles as Record<string, { file: string; w: number; h: number }>)[o.title] ? art(s, (ART.titles as Record<string, { file: string; w: number; h: number }>)[o.title], o.title, `font-family:${SERIF};font-size:36px;line-height:1.15;color:${C.ink}`) : esc(o.title)}</h1>
${o.body}
${gap(10)}${rule}${gap(18)}
${small(`Questions? Reply to this email or write to <a href="mailto:hello@22north.in" style="color:${C.ink}">hello@22north.in</a>${s.phone ? ` or call ${esc(s.phone)}` : ""}.`)}
</td></tr></table></td></tr>
<tr><td align="center" style="padding:28px 20px 6px;font-family:${SERIF};font-style:italic;font-size:16px;color:${C.ink}">Made by hand in India.</td></tr>
<tr><td align="center" style="padding:6px 20px 0;font-family:${SANS};font-size:12px;line-height:1.8;color:${C.mute}">${link("Shipping &amp; returns", "/shipping-and-returns")} &nbsp;·&nbsp; ${link("Privacy", "/privacy-policy")} &nbsp;·&nbsp; ${link("Terms", "/terms")}</td></tr>
<tr><td align="center" style="padding:10px 20px 0;font-family:${SANS};font-size:11px;line-height:1.7;color:${C.mute}">${esc(s.business ?? "22° North")}${s.address ? `<br>${esc(s.address)}` : ""}<br>You are receiving this because of an account, order or request at 22north.in.</td></tr>
</table></td></tr></table>

</body></html>`;
}
