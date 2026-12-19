import { STAR_DAYS, starsEarnedPaise } from "../site/stars-rule";
import { C, esc, p, small, button, facts, steps, slip, meta, panel, shopStrip, receipt, receiptText, layout, inr, type Site, type OrderLike } from "./email-layout";

export type Msg = { subject: string; html: string; text: string };
export type TOrder = OrderLike & { email: string; trackingRef: string | null; createdAt?: string };
const track = (s: Site, o: TOrder) => `${s.url}/track?id=${o.id}`;
const paidOnline = (o: TOrder) => o.method === "online";

const names = (o: TOrder) => o.lines.map((l) => l.name);
export const orderConfirmation = (s: Site, o: TOrder): Msg => ({
  subject: `Your 22° North order ${o.id}`,
  html: layout(s, {
    preheader: `Order ${o.id} is confirmed. Packing begins shortly.`, hero: { file: "hero-lit", alt: "A lit stone candle beside flowers" }, eyebrow: `Order ${o.id}`, title: "Thank you. Your order is in.",
    body: p(paidOnline(o) ? "Your order is with our team now. Every candle and dhoop is packed by hand, and we will message you the day it ships." : "Your order is with our team now. Every candle and dhoop is packed by hand, and we will message you the day it ships. You pay at your doorstep, so keep cash or UPI ready.")
      + steps(0) + meta([["Payment", paidOnline(o) ? "Paid online" : "Pay on delivery"], ["Items", String(o.lines.reduce((n, l) => n + l.qty, 0))], ["Total", inr(o.totalPaise)]])
      + slip(receipt(o, s)) + button("Track your order", track(s, o)) + shopStrip(s, "While you wait", names(o)),
  }),
  text: `Thank you. Your order ${o.id} is ${paidOnline(o) ? "paid" : "placed"}.\n\n${receiptText(o)}\n\nTrack it: ${track(s, o)}`,
});

export const orderShipped = (s: Site, o: TOrder): Msg => ({
  subject: `Your 22° North order ${o.id} is on its way`,
  html: layout(s, {
    preheader: `Order ${o.id} has left our studio.`, hero: { file: "hero-bamboo", alt: "Hand-rolled incense on bamboo" }, eyebrow: `Order ${o.id}`, title: "Your order is out the door.",
    body: p("It has left our studio and is headed to you. Delivery usually takes a few working days.")
      + steps(2) + meta([["Order", esc(o.id)], ["Tracking", o.trackingRef ? esc(o.trackingRef) : "On the way"]]) + button("Track your order", track(s, o))
      + small("Candles are handmade and a little delicate. If anything arrives broken, send us a photo within 48 hours by replying here, and we will make it right."),
  }),
  text: `Order ${o.id} has shipped.${o.trackingRef ? `\nTracking reference: ${o.trackingRef}` : ""}\n\nTrack it: ${track(s, o)}`,
});

export const orderDelivered = (s: Site, o: TOrder, reviewUrl?: string | null): Msg => ({
  subject: `Your 22° North order ${o.id} has arrived`,
  html: layout(s, {
    preheader: "Delivered. Time to light the first one.", hero: { file: "hero-shelf", alt: "Clay pieces on a shelf" }, eyebrow: `Order ${o.id}`, title: "It has reached you.",
    body: p("Light the first one this evening, maybe with a cup of chai. Then tell us how it smells. Reply to this email and a real person will read it.")
      + steps(3)
      + (starsEarnedPaise(o.subtotalPaise, o.discountPaise) > 0 ? panel(`${starsEarnedPaise(o.subtotalPaise, o.discountPaise) / 100} North Rituals added`, `Each is worth ₹1 off your next order, and they last ${STAR_DAYS} days.`) : "")
      + (reviewUrl ? button("Share your review", reviewUrl) : button("Visit the shop", `${s.url}/collections`)) + small(`Your GST invoice is available any time: <a href="${esc(s.url)}/invoice/${esc(o.id)}?email=${encodeURIComponent(o.email)}" style="color:#241C17">view invoice</a>.`),
  }),
  text: `Order ${o.id} has been delivered. Time to light the first one.\n\n${reviewUrl ? `Review your order: ${reviewUrl}\n\n` : ""}Invoice: ${s.url}/invoice/${o.id}?email=${encodeURIComponent(o.email)}`,
});

export const orderCancelled = (s: Site, o: TOrder): Msg => ({
  subject: `Your 22° North order ${o.id} was cancelled`,
  html: layout(s, {
    preheader: `Order ${o.id} has been cancelled.`, hero: { file: "hero-shelf", alt: "Clay pieces on a shelf" }, eyebrow: `Order ${o.id}`, title: "Your order is cancelled.",
    body: p("We have cancelled this order, so nothing will be shipped." + (paidOnline(o) ? " Your money goes back to the way you paid. Banks can take 5 to 7 working days to show it." : ""))
      + meta([["Amount", inr(o.totalPaise)], ["Payment", paidOnline(o) ? "Paid online" : "Pay on delivery"]]) + p("Did something go wrong, or did you change your mind? Reply and tell us. We will sort it out.") + button("Back to the shop", `${s.url}/collections`),
  }),
  text: `Order ${o.id} was cancelled.${paidOnline(o) ? " If you paid online, the refund takes 5 to 7 working days." : ""}\n\nWrite to us any time: hello@22north.in`,
});

export const orderRefunded = (s: Site, o: TOrder): Msg => ({
  subject: `Your refund for order ${o.id}`,
  html: layout(s, {
    preheader: `${inr(o.totalPaise)} is on its way back to you.`, hero: { file: "hero-shelf", alt: "Clay pieces on a shelf" }, eyebrow: `Order ${o.id}`, title: "Your refund has been sent.",
    body: p("We have sent your money back the way you paid. Your bank can take 5 to 7 working days to show it.")
      + meta([["Refund", inr(o.totalPaise)], ["Arrives", "5 to 7 working days"]]) + p("Sorry this one did not work out. We hope to see you again.") + button("Back to the shop", `${s.url}/collections`),
  }),
  text: `Order ${o.id}: ${inr(o.totalPaise)} has been refunded to your original payment method. Banks take 5 to 7 working days.`,
});

export const backInStock = (s: Site, product: { name: string; slug: string; tagline?: string }): Msg => ({
  subject: `${product.name} is back at 22° North`,
  html: layout(s, {
    preheader: `${product.name} is available again.`, hero: { file: "hero-incense", alt: "Incense, lit" }, eyebrow: "Back in stock", title: `${product.name} is back.`,
    body: p(product.tagline ? esc(product.tagline) : "The one you were waiting for is available again.") + p("It is a small batch, so we would not wait too long.") + button("View the piece", `${s.url}/products/${product.slug}`)
      + small("You asked us to tell you, so here is one email. That is all.") + shopStrip(s, "Also from the studio", [product.name]),
  }),
  text: `${product.name} is back in stock.\n\n${s.url}/products/${product.slug}`,
});

export const cartReminder = (s: Site, lines: { name: string; qty: number }[], unsubUrl: string): Msg => ({
  subject: "You left something at 22° North",
  html: layout(s, {
    preheader: "Your bag is still waiting.", hero: { file: "hero-shelf", alt: "Clay pieces on a shelf" }, eyebrow: "Your bag", title: "Your bag is still here.",
    body: p("You left these behind:") + slip(facts(lines.map((l) => [esc(l.name), l.qty > 1 ? `&times; ${l.qty}` : "1"] as [string, string]), true))
      + p("Open the shop on the same phone or computer and your bag will be there. We pour in small batches, so they do sell out.") + button("Back to checkout", `${s.url}/checkout`)
      + small(`You are getting this one reminder because you started a checkout. <a href="${esc(unsubUrl)}" style="color:${C.mute}">Do not remind me again</a>.`),
  }),
  text: `You left these at 22° North:\n${lines.map((l) => `${l.name} x ${l.qty}`).join("\n")}\n\nReturn to checkout: ${s.url}/checkout\n\nNo more reminders: ${unsubUrl}`,
});

export const ownerAlert = (s: Site, o: TOrder): Msg => ({
  subject: `New order ${o.id}: ${inr(o.totalPaise)} (${paidOnline(o) ? "paid" : "pay on delivery"})`,
  html: layout(s, {
    preheader: `${o.email} ordered ${inr(o.totalPaise)}.`, eyebrow: `Order ${o.id}`, title: "A new order to pack.",
    body: meta([["Customer", esc(o.email)], ["Payment", paidOnline(o) ? "Paid online" : "Pay on delivery"]]) + slip(receipt(o, s)) + button("Open orders", `${s.url}/admin`),
  }),
  text: `New order ${o.id} from ${o.email}\n\n${receiptText(o)}\n\n${s.url}/admin`,
});

export const welcome = (s: Site, name?: string): Msg => ({
  subject: "Welcome to 22° North",
  html: layout(s, { preheader: "Your account is ready.", hero: { file: "hero-potter", alt: "A potter at work" }, eyebrow: "Your account", title: name ? `Welcome, ${name}.` : "Welcome.", body: p("Your account is ready. Save your addresses so checkout takes a minute, and keep a wishlist for the things you are eyeing.") + panel("North Rituals", "Every order earns stars, worth ₹1 each on your next one. They arrive when your order does.") + button("Go to my account", `${s.url}/account`) + shopStrip(s, "Begin with") }),
  text: `Welcome to 22° North. Your account: ${s.url}/account`,
});

// Supabase sends sign-in emails itself. These use its own placeholders; paste each into Supabase → Authentication → Emails.
const link = "{{ .ConfirmationURL }}";
export const authTemplates: Record<string, { subject: string; build: (s: Site) => string }> = {
  "confirm-signup": { subject: "Confirm your 22° North account", build: (s) => layout(s, { preheader: "One tap to confirm your email.", title: "Welcome to 22° North.", body: p("One tap and your account is ready. After that you can save your addresses, keep a wishlist and follow every order from our studio to your door.") + button("Confirm my email", link) + small(`Button not working? Paste this link into your browser:<br><a href="${link}" style="color:${C.mute};word-break:break-all">${link}</a>`) + small("Did not sign up? Ignore this mail, nothing will happen.") }) },
  "magic-link": { subject: "Your 22° North sign-in link", build: (s) => layout(s, { preheader: "Your sign-in link. It works once.", title: "Your sign-in link.", body: p("Tap to sign in, no password needed. The link works once and expires soon.") + button("Sign in", link) + small("Did not ask for this? Ignore this mail.") }) },
  "reset-password": { subject: "Reset your 22° North password", build: (s) => layout(s, { preheader: "Choose a new password.", title: "Reset your password.", body: p("Forgot your password? It happens. Tap below to set a new one.") + button("Choose a new password", link) + small("Did not ask for this? Ignore this mail and your password stays as it is.") }) },
  "change-email": { subject: "Confirm your new email", build: (s) => layout(s, { preheader: "Confirm the change to your email.", title: "Confirm your new email.", body: p("Tap below to make this the email for your account.") + button("Confirm new email", link) }) },
  "invite": { subject: "You are invited to 22° North", build: (s) => layout(s, { preheader: "Accept your invitation.", title: "You are invited.", body: p("You have been invited to 22° North. Tap below to set up your account.") + button("Accept invitation", link) }) },
};
