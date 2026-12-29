// Emails sent by the automations. Customer mails reuse the shop's email layout (read-only import); owner mails are plain, text first.
import { C, esc, p, lede, small, items, bagNotes, bagText, button, slip, layout, inr, type Site, type Bag } from "./email-layout";
import type { Msg } from "./email-templates";

const unsubLine = (unsubUrl: string, why: string) => small(`${why} <a href="${esc(unsubUrl)}" style="color:${C.mute}">Do not email me again</a>.`);

/** Reminder 2: a gentle second nudge, with an optional existing coupon code. */
export const cartReminderTwo = (s: Site, bag: Bag, unsubUrl: string, code?: string | null): Msg => { const back = bag.restoreUrl ?? `${s.url}/checkout`; return {
  subject: code ? "A small thank-you for your bag at 22° North" : "Still thinking it over?",
  html: layout(s, {
    preheader: code ? `Use ${code} at checkout.` : "Your bag is still saved.", hero: { file: "hero-shelf", alt: "Clay pieces on a shelf" }, theme: "brown", eyebrow: "Your bag", title: "Your bag is still here.",
    body: lede(code ? "In case it helps, here is a code for your bag. Add it at checkout." : "Your bag is still saved if you would like to come back to it.") + slip(items(s, bag.lines)) + bagNotes(bag)
      + (code ? `<p style="margin:18px 0 0;text-align:center;font-family:Helvetica,Arial,sans-serif;font-size:15px;color:${C.ink}">Your code: <b>${esc(code)}</b></p>` : "") + button("Back to checkout", back)
      + unsubLine(unsubUrl, "This is the last reminder about this bag."),
  }),
  text: `Your bag at 22° North is still saved:\n${bagText(bag.lines)}\n${code ? `\nYour code: ${code}\n` : ""}\nReturn to checkout: ${back}\n\nNo more emails: ${unsubUrl}`,
}; };

/** Follow-up asking for a review, about a week after delivery. */
export const reviewRequest = (s: Site, o: { name?: string; lines: { name: string }[] }, reviewUrl: string, unsubUrl: string): Msg => {
  const first = (o.name ?? "").trim().split(/\s+/)[0], names = [...new Set(o.lines.map((l) => l.name))];
  return {
    subject: "How is your order from 22° North?",
    html: layout(s, {
      preheader: "A few words from you help others choose.", hero: { file: "hero-shelf", alt: "Clay pieces on a shelf" }, theme: "brown", eyebrow: "Your order", title: "How is it going?",
      body: lede(`${first ? esc(first) + ", y" : "Y"}our order should have reached you by now. If you have a minute, tell us what you think. It helps other people choose.`)
        + slip(items(s, names.map((name) => ({ name, qty: 1 })))) + button("Write a review", reviewUrl)
        + unsubLine(unsubUrl, "You are getting this one note because you ordered from us."),
    }),
    text: `${first ? first + ", y" : "Y"}our order from 22° North should have reached you. If you have a minute, a review helps other people choose:\n${reviewUrl}\n\nNo more emails like this: ${unsubUrl}`,
  };
};

/** Campaign tags, so Google Analytics (already on the site) can show which emails bring orders. */
const utm = (campaign: string) => `utm_source=22north&utm_medium=email&utm_campaign=${campaign}`;
const tagged = (url: string, campaign: string) => url + (url.includes("?") ? "&" : "?") + utm(campaign);
/** Gmail on a phone cuts a subject near 45 characters, so the longest wording that fits wins. */
const fit = (...options: string[]) => options.find((x) => x.length <= 46) ?? options[options.length - 1];
const firstName = (n?: string) => (n ?? "").trim().split(/\s+/)[0];
/** "Stone Candle" or "Stone Candle in Sandalwood" (the option is "Sandalwood, 150 g"; the size is dropped). */
const called = (l: { name: string; option?: string }) => { const sc = (l.option ?? "").split(",")[0].trim(); return sc && !/^\d/.test(sc) ? `${l.name} in ${sc}` : l.name; };
/** Joins names the way a person would: "A", "A and B", "A, B and C". */
const list = (xs: string[]) => xs.length < 2 ? xs.join("") : xs.slice(0, -1).join(", ") + " and " + xs[xs.length - 1];
const ago = (d: number) => d < 14 ? `${d} days ago` : d < 60 ? `${Math.round(d / 7)} weeks ago` : `${Math.round(d / 30)} months ago`;

/** Refill nudge: once, a few weeks after a candle or incense order arrives. Names the exact thing they bought, in their scent. The button goes to the account, where "Buy again" puts the last order back in the bag. */
export const refillRequest = (s: Site, o: { name?: string; lines: { name: string; qty: number; option?: string }[]; days: number; kind: "candle" | "incense" }, unsubUrl: string, direct?: string | null): Msg => {
  const first = firstName(o.name), link = tagged(direct ?? `${s.url}/account`, "refill"), named = [...new Set(o.lines.map(called))], plain = [...new Set(o.lines.map((l) => l.name))], one = named.length === 1, thing = list(named);
  const hi = first ? first + ", " : "";
  const subject = one ? fit(`${hi}is your ${named[0]} running low?`, `${hi}is your ${plain[0]} running low?`, `${hi}running low?`) : fit(`${hi}time to restock?`, "Time to restock?");
  const lead = o.kind === "candle"
    ? `Your ${thing} reached you ${ago(o.days)}. A candle burned most evenings is close to done by now.`
    : `Your ${thing} reached you ${ago(o.days)}. A pack goes quickly once lighting it becomes part of the evening.`;
  const how = direct ? `Want ${one ? "it" : "them"} again? Tap <b>Buy again</b> and ${one ? "it goes" : "they go"} straight into your bag. No sign-in needed.` : `Want ${one ? "it" : "them"} again? Sign in and tap <b>Buy again</b> on your last order. It takes a few seconds.`;
  const hows = direct ? `Tap Buy again and ${one ? "it goes" : "they go"} straight into your bag. No sign-in needed:` : `Sign in and tap Buy again on your last order:`;
  const candle = o.kind === "candle";
  return {
    subject,
    html: layout(s, {
      preheader: `Same ${one ? "one" : "ones"}, ready to go back in your bag.`, hero: { file: candle ? "hero-lit" : "hero-incense", alt: candle ? "A flame lit at a small shrine" : "Incense smoke curling up" }, theme: candle ? "umber" : "moss", eyebrow: "Your ritual", title: candle ? "Running low?" : "Time to restock?",
      body: lede(`${first ? esc(first) + ", " : ""}${esc(first ? lead.charAt(0).toLowerCase() + lead.slice(1) : lead)}`)
        + p(how)
        + slip(items(s, o.lines, "?" + utm("refill"))) + button("Buy again", link)
        + unsubLine(unsubUrl, "You are getting this one note because you ordered from us."),
    }),
    text: `${first ? first + ", y" : "Y"}${lead.slice(1)}\n\n${hows}\n${link}\n\nNo more emails like this: ${unsubUrl}`,
  };
};

/** Win-back: one gentle note to someone who has not ordered for a while. No discount, just the thing they bought and a way back.
 *  `ritual` is false for someone who only bought home decor, who gets words about their home rather than an evening ritual. */
export const winbackRequest = (s: Site, o: { name?: string; lines: { name: string; qty: number; option?: string }[]; days: number; ritual?: boolean }, unsubUrl: string, direct?: string | null): Msg => {
  const first = firstName(o.name), link = tagged(direct ?? `${s.url}/account`, "winback"), named = [...new Set(o.lines.map(called))], thing = list(named.slice(0, 2)), ritual = o.ritual !== false;
  const since = o.days >= 60 ? `about ${Math.round(o.days / 30)} months` : `${o.days} days`;
  const hi = first ? first + ", " : "", plain = o.lines[0]?.name ?? "";
  const subject = !thing ? fit(`${hi}it has been a while`, "It has been a while")
    : ritual ? fit(`${hi}your shelf misses the ${named[0]}`, `${hi}your shelf misses the ${plain}`, `${hi}your shelf misses you`)
    : fit(`${hi}how is the ${named[0]} looking?`, `${hi}how is the ${plain} looking?`, `${hi}how is your home looking?`);
  const lead = ritual
    ? `It has been ${since} since your ${thing || "order"} arrived. If the evening ritual has gone quiet, this is a small nudge.`
    : `It has been ${since} since your ${thing || "order"} arrived. If there is a corner still waiting for something, this is a small nudge.`;
  const title = ritual ? "Still lighting up?" : "Room for one more?";
  const how = direct ? "Tap <b>Buy again</b> and your last order goes straight into your bag. No sign-in needed." : "Your last order is saved. Sign in and tap <b>Buy again</b>, and it goes straight back in your bag.";
  return {
    subject,
    html: layout(s, {
      preheader: thing ? `Your ${named[0]} is saved. Buy again takes a few seconds.` : "Your last order is saved.", hero: { file: "hero-shelf", alt: "Clay pieces on a shelf" }, theme: ritual ? "brown" : "clay", eyebrow: "From 22° North", title,
      body: lede(first ? esc(first) + ", " + esc(lead.charAt(0).toLowerCase() + lead.slice(1)) : esc(lead))
        + p(how)
        + (o.lines.length ? slip(items(s, o.lines, "?" + utm("winback"))) : "") + button("Buy again", link)
        + unsubLine(unsubUrl, "You are getting this one note because you ordered from us."),
    }),
    text: `${first ? first + ", " + lead.charAt(0).toLowerCase() + lead.slice(1) : lead}\n\n${direct ? "Tap Buy again and your last order goes straight into your bag. No sign-in needed:" : "Your last order is saved. Sign in and tap Buy again:"}\n${link}\n\nNo more emails like this: ${unsubUrl}`,
  };
};

export type Summary = {
  toPack: number; toShip: number; codToConfirm: number; returnsWaiting: number; messagesUnanswered: number;
  lowStock: { name: string; left: number }[]; yesterday: { count: number; paise: number };
};
/** Anything the owner has to do (sales alone are not a to-do). */
export const summaryTodo = (d: Summary) => d.toPack + d.toShip + d.codToConfirm + d.returnsWaiting + d.messagesUnanswered + d.lowStock.length;

export const dailySummary = (s: Site, d: Summary, dateText: string): Msg => {
  const rows: [string, string][] = [
    ["Orders to pack", String(d.toPack)], ["Orders packed, waiting to ship", String(d.toShip)], ["Cash on delivery to confirm", String(d.codToConfirm)],
    ["Returns waiting", String(d.returnsWaiting)], ["Messages not answered", String(d.messagesUnanswered)],
    ["Yesterday's sales", `${d.yesterday.count} order${d.yesterday.count === 1 ? "" : "s"}, ${inr(d.yesterday.paise)}`],
  ];
  const low = d.lowStock.map((l) => `${l.name}: ${l.left === 0 ? "sold out" : l.left + " left"}`);
  const todo = summaryTodo(d);
  const text = `Good morning. Your shop on ${dateText}:\n\n${rows.map(([k, v]) => `${k}: ${v}`).join("\n")}\n\nRunning low:\n${low.length ? low.map((x) => "- " + x).join("\n") : "- nothing"}\n\nOpen the admin: ${s.url}/admin\n`;
  const html = `<div style="font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.6;color:#222"><p>Good morning. Your shop on ${esc(dateText)}:</p>`
    + `<table role="presentation" cellpadding="6" cellspacing="0" style="border-collapse:collapse">${rows.map(([k, v]) => `<tr><td>${esc(k)}</td><td><b>${esc(v)}</b></td></tr>`).join("")}</table>`
    + `<p><b>Running low</b></p>${low.length ? `<ul>${low.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>` : "<p>Nothing.</p>"}`
    + `<p><a href="${esc(s.url)}/admin">Open the admin</a></p></div>`;
  return { subject: todo ? `22° North: ${todo} thing${todo === 1 ? "" : "s"} to look at today` : "22° North: nothing waiting today", html, text };
};

export const backupNote = (s: Site, dateText: string): Msg => ({
  subject: "22° North: your weekly backup is ready to download",
  text: `It is Sunday (${dateText}). Please download this week's backup of your orders, customers, products and coupons.\n\n1. Open ${s.url}/admin and go to More, then Marketing, then Automations.\n2. Press "Download backup".\n3. Keep the file somewhere safe, such as Google Drive.\n\nThis takes one minute.`,
  html: `<div style="font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.6;color:#222"><p>It is Sunday (${esc(dateText)}). Please download this week's backup of your orders, customers, products and coupons.</p><ol><li>Open <a href="${esc(s.url)}/admin">the admin</a> and go to More, then Marketing, then Automations.</li><li>Press <b>Download backup</b>.</li><li>Keep the file somewhere safe, such as Google Drive.</li></ol><p>This takes one minute.</p></div>`,
});
