import { STAR_DAYS, starsEarnedPaise } from "../site/stars-rule";
import { C, esc, p, lede, small, items, bagNotes, bagText, button, facts, steps, slip, meta, panel, shopStrip, receipt, receiptText, layout, inr, type Site, type OrderLike, type Bag } from "./email-layout";

export type Msg = { subject: string; html: string; text: string };
export type TOrder = OrderLike & { email: string; trackingRef: string | null; refundedPaise?: number; ship?: { phone?: string; line1?: string; line2?: string; city?: string; state?: string; pincode?: string } | null; createdAt?: string; name?: string; city?: string; pincode?: string };
const first = (o: TOrder) => (o.name ?? "").trim().split(/\s+/)[0] || "";
const to = (o: TOrder) => [o.name?.trim(), [o.city, o.pincode].filter(Boolean).join(" ")].filter(Boolean).join(", ");
const track = (s: Site, o: TOrder) => `${s.url}/track?id=${o.id}`;
/** What was actually refunded when the store knows it, else the whole order. */
const refund = (o: TOrder) => (o.refundedPaise && o.refundedPaise > 0 ? o.refundedPaise : o.totalPaise);
const addr = (o: TOrder) => { const a = o.ship; if (!a) return o.name || o.city ? esc(to(o)) : ""; return [o.name, a.line1, a.line2, [a.city, a.state].filter(Boolean).join(", "), a.pincode].filter(Boolean).map((x) => esc(String(x))).join("<br>"); };
const paidOnline = (o: TOrder) => o.method === "online";

const names = (o: TOrder) => o.lines.map((l) => l.name);
const who = (o: TOrder) => (first(o) ? `${esc(first(o))}, ` : "");
const WINDOW = "3 to 7 working days after it ships";

export const orderConfirmation = (s: Site, o: TOrder): Msg => ({
  subject: first(o) ? `${first(o)}, your 22° North order ${o.id}` : `Your 22° North order ${o.id}`,
  html: layout(s, {
    preheader: `Order ${o.id} is confirmed. Packing begins shortly.`, hero: { file: "hero-lit", alt: "A lit stone candle beside flowers" }, theme: "indigo", eyebrow: `Order ${o.id}`, title: "Thank you. Your order is in.",
    body: lede(`${who(o)}${first(o) ? "y" : "Y"}our order is with our team now. Every candle and dhoop is packed by hand, and we will message you the day it ships.`)
      + steps(0) + meta([["Delivering to", to(o) ? esc(to(o)) : "Your address"], ["Expected", WINDOW]])
      + slip(receipt(o, s)) + (paidOnline(o) ? "" : p("You pay at your doorstep, so please keep cash or UPI ready.")) + button("Track your order", track(s, o)) + shopStrip(s, "While you wait", names(o)),
  }),
  text: `Thank you${first(o) ? ", " + first(o) : ""}. Your order ${o.id} is ${paidOnline(o) ? "paid" : "placed"}.\n\nDelivering to: ${to(o) || "your address"}\nExpected: ${WINDOW}\n\n${receiptText(o)}${paidOnline(o) ? "" : "\n\nPay at your doorstep: keep cash or UPI ready."}\n\nTrack it: ${track(s, o)}`,
});

export const orderShipped = (s: Site, o: TOrder): Msg => ({
  subject: `Your 22° North order ${o.id} is on its way`,
  html: layout(s, {
    preheader: `Order ${o.id} has left our studio.`, hero: { file: "hero-bamboo", alt: "Hand-rolled incense on bamboo" }, theme: "brown", eyebrow: `Order ${o.id}`, title: "Your order is out the door.",
    body: lede(`${who(o)}${first(o) ? "i" : "I"}t has left our studio and is headed to you.`)
      + steps(2) + meta([["Delivering to", to(o) ? esc(to(o)) : "Your address"], ["Tracking", o.trackingRef ? `<a href="${esc(track(s, o))}" style="color:${C.ink}">${esc(o.trackingRef)}</a>` : "On the way"]]) + button("Track your order", track(s, o))
      + small("Delivery usually takes 3 to 7 working days. Candles are handmade and a little delicate: if anything arrives broken, send us a photo within 48 hours by replying here, and we will make it right."),
  }),
  text: `Order ${o.id} has shipped.${o.trackingRef ? `\nTracking reference: ${o.trackingRef}` : ""}\nDelivering to: ${to(o) || "your address"}\n\nTrack it: ${track(s, o)}`,
});

export const orderDelivered = (s: Site, o: TOrder, reviewUrl?: string | null): Msg => {
  const stars = starsEarnedPaise(o.subtotalPaise, o.discountPaise) / 100;
  return {
    subject: `Your 22° North order ${o.id} has arrived`,
    html: layout(s, {
      preheader: "Delivered. We hope you love it.", hero: { file: "hero-shelf", alt: "Clay pieces on a shelf" }, theme: "moss", eyebrow: `Order ${o.id}`, title: "It has reached you.",
      body: lede(o.lines.length && o.lines.every((l) => /vessel|jar/i.test(l.name)) ? "Give it a place on the shelf, and tell us how it looks in your home. Reply to this email and a real person will read it." : "Light the first one this evening, maybe with a cup of chai. Then tell us how it smells. Reply to this email and a real person will read it.")
        + steps(3)
        + (stars > 0 ? panel(`${stars} North Rituals added`, `Each is worth ₹1 off your next order, and they last ${STAR_DAYS} days.`) : "")
        + (reviewUrl ? button("Share your review", reviewUrl) : button("Visit the shop", `${s.url}/collections`)) + small(`Your GST invoice is available any time: <a href="${esc(s.url)}/invoice/${esc(o.id)}?email=${encodeURIComponent(o.email)}" style="color:${C.ink}">view invoice</a>.`),
    }),
    text: `Order ${o.id} has been delivered. Time to light the first one.\n\n${reviewUrl ? `Review your order: ${reviewUrl}\n\n` : ""}Invoice: ${s.url}/invoice/${o.id}?email=${encodeURIComponent(o.email)}`,
  };
};

// Bad news gets no photograph: a plain, quiet page. Warm and human, but the first lines still say plainly what happened and what happens to the money.
export const orderCancelled = (s: Site, o: TOrder): Msg => {
  const paid = paidOnline(o), one = o.lines[0]?.name ?? "", nm = names(o).slice(0, 3).map(esc).join(", ") + (o.lines.length > 3 ? " and more" : "");
  const money = paid ? `Your ${inr(refund(o))} is coming back to you, the same way you paid.` : "You have not been charged a rupee, and there is nothing to pay at the door. You are all clear.";
  return {
    subject: `Your 22° North order ${o.id} was cancelled`,
    html: layout(s, {
      preheader: paid ? `We cancelled order ${o.id}. Your ${inr(refund(o))} is coming back to you.` : `We cancelled order ${o.id}. Nothing was charged.`, theme: "clay", eyebrow: `Order ${o.id}`, title: "We are sorry about this one.",
      body: lede(`${first(o) ? `Hi ${esc(first(o))}, w` : "W"}e have cancelled your order, so nothing will be shipped. ${money}`)
        + meta(paid ? [["Refund", inr(refund(o))], ["Arrives", "5 to 7 working days"]] : [["Charged", "Nothing"], ["To pay at delivery", "Nothing"]])
        + (nm ? small(`What was in it: ${nm}.`) : "")
        + p("We make every candle and dhoop by hand, in small batches, so we never like letting an order go. If this was not what you wanted, or you would like us to make it work, just reply to this email. It reaches a real person on our small team, and we will sort it out with you.")
        + (one ? p(`Still thinking about the ${esc(one)}? We would be glad to pack it for you.`) : "")
        + button("Order again", `${s.url}/collections`)
        + p("Thank you for trying us. We hope to light your evening soon.") + shopStrip(s, "Fresh from the studio", names(o)),
    }),
    text: `${first(o) ? `Hi ${first(o)}, w` : "W"}e have cancelled your order ${o.id}, so nothing will be shipped.\n\n${paid ? `Your ${inr(refund(o))} is coming back to you, the same way you paid. Banks take 5 to 7 working days to show it.` : "You have not been charged a rupee, and there is nothing to pay at the door. You are all clear."}\n\nWe make every candle and dhoop by hand, so we never like letting an order go. If this was not what you wanted, reply to this email and a real person will sort it out with you.\n\nOrder again: ${s.url}/collections\nQuestions: hello@22north.in\n\nThank you for trying us. We hope to light your evening soon.`,
  };
};

export const orderRefunded = (s: Site, o: TOrder): Msg => ({
  subject: `Your refund for order ${o.id}`,
  html: layout(s, {
    preheader: `${inr(refund(o))} is on its way back to you.`, theme: "umber", eyebrow: `Order ${o.id}`, title: "Your refund has been sent.",
    body: lede("We have sent your money back the way you paid. Your bank can take 5 to 7 working days to show it.")
      + meta([["Refund", inr(refund(o))], ["Arrives", "5 to 7 working days"]]) + p("Sorry this one did not work out. We hope to see you again.") + button("Back to the shop", `${s.url}/collections`),
  }),
  text: `Order ${o.id}: ${inr(refund(o))} has been refunded to your original payment method. Banks take 5 to 7 working days.`,
});

export const backInStock = (s: Site, product: { name: string; slug: string; tagline?: string }): Msg => ({
  subject: `${product.name} is back at 22° North`,
  html: layout(s, {
    preheader: `${product.name} is available again.`, hero: { file: "hero-incense", alt: "Incense, lit" }, theme: "clay", eyebrow: "Back in stock", title: `${product.name} is back.`,
    body: lede(product.tagline ? esc(product.tagline) : "The one you were waiting for is available again.") + p("It is a small batch, so we would not wait too long.") + button("View the piece", `${s.url}/products/${product.slug}`)
      + small("You asked us to tell you, so here is one email. That is all.") + shopStrip(s, "Also from the studio", [product.name]),
  }),
  text: `${product.name} is back in stock.\n\n${s.url}/products/${product.slug}`,
});

export const cartReminder = (s: Site, bag: Bag, unsubUrl: string): Msg => {
  const back = bag.restoreUrl ?? `${s.url}/checkout`;
  return {
    subject: "You left something at 22° North",
    html: layout(s, {
      preheader: "Hand-poured in small batches. Your bag is saved.", hero: { file: "hero-shelf", alt: "Clay pieces on a shelf" }, theme: "brown", eyebrow: "Your bag", title: "Hand-poured, and waiting.",
      body: lede("Everything here is made by hand in small batches. Your bag is saved, on this phone or any other device.") + slip(items(s, bag.lines)) + bagNotes(bag)
        + button("Back to checkout", back) + small("We pour in small batches, so they do sell out.")
        + small(`You are getting this one reminder because you started a checkout. <a href="${esc(unsubUrl)}" style="color:${C.mute}">Do not remind me again</a>.`),
    }),
    text: `Hand-poured in small batches, and your bag is saved:\n${bagText(bag.lines)}\n\nReturn to checkout: ${back}\n\nNo more reminders: ${unsubUrl}`,
  };
};

export const ritualsExpiring = (s: Site, paise: number, expiresAt: string, unsubUrl: string): Msg => {
  const n = paise / 100, when = new Date(expiresAt).toLocaleDateString("en-IN", { day: "numeric", month: "long" });
  return {
    subject: `${n} North Rituals expire on ${when}`,
    html: layout(s, {
      preheader: `Use them by ${when}.`, hero: { file: "hero-shelf", alt: "Clay pieces on a shelf" }, theme: "brown", eyebrow: "North Rituals", title: `${n} Rituals, until ${when.replace(" ", "\u00a0")}.`,
      body: lede(`You have ${inr(paise)} to spend on your next order. They lapse on ${esc(when)}, and a lapsed Ritual cannot be brought back.`) + p("Tick “Use my North Rituals” at checkout and they come off the price of your goods.") + button("Spend them", `${s.url}/collections`)
        + small(`One reminder per batch. <a href="${esc(unsubUrl)}" style="color:${C.mute}">Stop these emails</a>.`),
    }),
    text: `You have ${n} North Rituals that expire on ${when}. Use them at checkout: ${s.url}/collections\n\nStop these emails: ${unsubUrl}`,
  };
};

// For the owner: plain and quick to scan. No photograph, no shop row.
export const ownerAlert = (s: Site, o: TOrder): Msg => ({
  subject: `New order ${o.id}: ${inr(o.totalPaise)} (${paidOnline(o) ? "paid" : "pay on delivery"})`,
  html: layout(s, {
    preheader: `${o.email} ordered ${inr(o.totalPaise)}.`, theme: "night", eyebrow: `Order ${o.id}`, title: "A new order to pack.",
    body: meta([["Customer", esc(o.name || o.email)], ["Payment", paidOnline(o) ? "Paid online" : "Pay on delivery"]])
      + small(`${esc(o.email)}${o.ship?.phone ? " · " + esc(o.ship.phone) : ""}`) + (addr(o) ? `<p style="margin:0 0 22px;text-align:center;font-family:Helvetica,Arial,sans-serif;font-size:14px;line-height:1.7;color:${C.ink}"><b>Ship to</b><br>${addr(o)}</p>` : "") + slip(receipt(o, s)) + button("Open orders", `${s.url}/admin`),
  }),
  text: `New order ${o.id} from ${o.name ? o.name + " " : ""}${o.email}${o.ship?.phone ? " " + o.ship.phone : ""}\n${o.ship ? "Ship to: " + [o.name, o.ship.line1, o.ship.line2, o.ship.city, o.ship.state, o.ship.pincode].filter(Boolean).join(", ") + "\n" : ""}\n${receiptText(o)}\n\n${s.url}/admin`,
});

export const welcome = (s: Site, name?: string): Msg => ({
  subject: "Welcome to 22° North",
  html: layout(s, { preheader: "Your account is ready.", hero: { file: "hero-potter", alt: "A potter at work" }, theme: "indigo", eyebrow: "Your account", title: name ? `Welcome, ${name}.` : "Welcome.", body: lede("Your account is ready. Save your addresses so checkout takes a minute, and keep a wishlist for the things you are eyeing.") + panel("North Rituals", "Every order earns stars, worth ₹1 each on your next one. They arrive when your order does.") + button("Go to my account", `${s.url}/account`) + shopStrip(s, "Begin with") }),
  text: `Welcome to 22° North. Your account: ${s.url}/account`,
});

// Supabase sends sign-in emails itself. These use its own placeholders; paste each into Supabase → Authentication → Emails.
const link = "{{ .ConfirmationURL }}";
export const authTemplates: Record<string, { subject: string; build: (s: Site) => string }> = {
  "confirm-signup": { subject: "Confirm your 22° North account", build: (s) => layout(s, { theme: "indigo", preheader: "One tap to confirm your email.", title: "Welcome to 22° North.", body: lede("One tap and your account is ready. After that you can save your addresses, keep a wishlist and follow every order from our studio to your door.") + button("Confirm my email", link) + small(`Button not working? Paste this link into your browser:<br><a href="${link}" style="color:${C.mute};word-break:break-all">${link}</a>`) + small("Did not sign up? Ignore this mail, nothing will happen.") }) },
  "magic-link": { subject: "Your 22° North sign-in link", build: (s) => layout(s, { theme: "brown", preheader: "Your sign-in link. It works once.", title: "Your sign-in link.", body: lede("Tap to sign in, no password needed. The link works once and expires soon.") + button("Sign in", link) + small("Did not ask for this? Ignore this mail.") }) },
  "reset-password": { subject: "Reset your 22° North password", build: (s) => layout(s, { theme: "clay", preheader: "Choose a new password.", title: "Reset your password.", body: lede("Forgot your password? It happens. Tap below to set a new one.") + button("Choose a new password", link) + small("Did not ask for this? Ignore this mail and your password stays as it is.") }) },
  "change-email": { subject: "Confirm your new email", build: (s) => layout(s, { theme: "umber", preheader: "Confirm the change to your email.", title: "Confirm your new email.", body: lede("Tap below to make this the email for your account.") + button("Confirm new email", link) }) },
  "invite": { subject: "You are invited to 22° North", build: (s) => layout(s, { theme: "moss", preheader: "Accept your invitation.", title: "You are invited.", body: lede("You have been invited to 22° North. Tap below to set up your account.") + button("Accept invitation", link) }) },
};

// The courier is on the last leg. Short and calm: be reachable, keep the phone close.
export const orderOutForDelivery = (s: Site, o: TOrder): Msg => ({
  subject: `Your 22° North order ${o.id} arrives today`,
  html: layout(s, {
    preheader: "The courier is on the way to you now.", hero: { file: "hero-bamboo", alt: "Hand-rolled incense on bamboo" }, theme: "brown", eyebrow: `Order ${o.id}`, title: "It is out for delivery.",
    body: lede(`${who(o)}${first(o) ? "y" : "Y"}our parcel is with the courier and should reach you today. Please keep your phone close, as they may call.`)
      + steps(2) + (paidOnline(o) ? "" : p(`Pay at the door: ${inr(o.totalPaise)}. Cash or UPI is fine.`)) + button("Track your order", track(s, o)),
  }),
  text: `Order ${o.id} is out for delivery and should reach you today. Keep your phone close.${paidOnline(o) ? "" : ` Pay at the door: ${inr(o.totalPaise)}.`}\n\nTrack it: ${track(s, o)}`,
});

// The courier could not hand it over. Plain, no photograph, and tells the customer exactly what helps.
export const deliveryProblem = (s: Site, o: TOrder, reason?: string): Msg => ({
  subject: `We could not deliver your 22° North order ${o.id}`,
  html: layout(s, {
    preheader: "The courier could not reach you. A quick reply gets it moving.", theme: "clay", eyebrow: `Order ${o.id}`, title: "The courier could not reach you.",
    body: lede(`${who(o)}${first(o) ? "t" : "T"}he courier tried to deliver your order but could not hand it over${reason ? ` (${esc(reason.slice(0, 120))})` : ""}. They will usually try again the next working day.`)
      + p("To make the next try work: keep your phone on, and if your address or landmark is unclear, reply to this email with a better one. If you will be away, tell us and we will arrange another day.")
      + button("Track your order", track(s, o)) + small("After a few failed tries the parcel is sent back to us, and a returned order cannot be re-sent without a new booking."),
  }),
  text: `The courier could not deliver order ${o.id}${reason ? ` (${reason.slice(0, 120)})` : ""}. They usually try again the next working day. Keep your phone on, and reply to this email with a clearer address or landmark if needed.\n\nTrack it: ${track(s, o)}`,
});
