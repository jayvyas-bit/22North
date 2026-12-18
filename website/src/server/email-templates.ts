import { esc, p, small, button, facts, receipt, receiptText, layout, inr, type Site, type OrderLike } from "./email-layout";

export type Msg = { subject: string; html: string; text: string };
export type TOrder = OrderLike & { email: string; trackingRef: string | null; createdAt?: string };
const track = (s: Site, o: TOrder) => `${s.url}/track?id=${o.id}`;
const paidOnline = (o: TOrder) => o.method === "online";

export const orderConfirmation = (s: Site, o: TOrder): Msg => ({
  subject: `Your 22° North order ${o.id}`,
  html: layout(s, {
    preheader: `Order ${o.id} is confirmed. We will pack it by hand.`, eyebrow: "Order confirmed", title: paidOnline(o) ? "Thank you. We have your payment." : "Thank you. Your order is placed.",
    body: p(paidOnline(o) ? "Every piece is packed by hand, with care. We will write again the moment it leaves us." : "Every piece is packed by hand, with care. You pay when it arrives. We will write again the moment it leaves us.")
      + facts([["Order", esc(o.id)], ["Payment", paidOnline(o) ? "Paid online" : "Pay on delivery"]]) + receipt(o) + button("Track your order", track(s, o)),
  }),
  text: `Thank you. Your order ${o.id} is ${paidOnline(o) ? "paid" : "placed"}.\n\n${receiptText(o)}\n\nTrack it: ${track(s, o)}`,
});

export const orderShipped = (s: Site, o: TOrder): Msg => ({
  subject: `Your 22° North order ${o.id} is on its way`,
  html: layout(s, {
    preheader: `Order ${o.id} has left our studio.`, eyebrow: "Shipped", title: "It is on its way.",
    body: p("Your order has left our studio and is travelling to you. Delivery usually takes a few working days.")
      + facts([["Order", esc(o.id)], ...(o.trackingRef ? [["Tracking", esc(o.trackingRef)] as [string, string]] : [])]) + button("Track your order", track(s, o))
      + small("Handmade candles are fragile. If anything arrives damaged, photograph it and reply here within 48 hours and we will make it right."),
  }),
  text: `Order ${o.id} has shipped.${o.trackingRef ? `\nTracking reference: ${o.trackingRef}` : ""}\n\nTrack it: ${track(s, o)}`,
});

export const orderDelivered = (s: Site, o: TOrder): Msg => ({
  subject: `Your 22° North order ${o.id} has arrived`,
  html: layout(s, {
    preheader: "Delivered. We hope it brings a quiet hour.", eyebrow: "Delivered", title: "It has arrived.",
    body: p("We hope it brings a quiet hour to your home. Light a candle, let the incense settle, and tell us how it feels. A reply to this email goes straight to us.")
      + button("Visit the shop", `${s.url}/collections`) + small(`Your GST invoice is available any time: <a href="${esc(s.url)}/invoice/${esc(o.id)}" style="color:#241C17">view invoice</a>.`),
  }),
  text: `Order ${o.id} has been delivered. We hope it brings a quiet hour.\n\nInvoice: ${s.url}/invoice/${o.id}`,
});

export const orderCancelled = (s: Site, o: TOrder): Msg => ({
  subject: `Your 22° North order ${o.id} was cancelled`,
  html: layout(s, {
    preheader: `Order ${o.id} has been cancelled.`, eyebrow: "Cancelled", title: "Your order was cancelled.",
    body: p("This order will not be shipped." + (paidOnline(o) ? " If you paid online, your refund goes back to the original method and takes 5 to 7 working days." : ""))
      + facts([["Order", esc(o.id)], ["Amount", inr(o.totalPaise)]]) + p("If this is a surprise, or you would like to order again, just reply and we will help.") + button("Continue to the shop", `${s.url}/collections`),
  }),
  text: `Order ${o.id} was cancelled.${paidOnline(o) ? " If you paid online, the refund takes 5 to 7 working days." : ""}\n\nWrite to us any time: hello@22north.in`,
});

export const backInStock = (s: Site, product: { name: string; slug: string; tagline?: string }): Msg => ({
  subject: `${product.name} is back at 22° North`,
  html: layout(s, {
    preheader: `${product.name} is available again.`, eyebrow: "Back in stock", title: `${product.name} is back.`,
    body: p(product.tagline ? esc(product.tagline) : "The piece you asked about is available again.") + p("Small batches sell quickly, so we wanted you to know first.") + button("View the piece", `${s.url}/products/${product.slug}`)
      + small("You are getting this one email because you asked to be told. We will not write about it again."),
  }),
  text: `${product.name} is back in stock.\n\n${s.url}/products/${product.slug}`,
});

export const ownerAlert = (s: Site, o: TOrder): Msg => ({
  subject: `New order ${o.id}: ${inr(o.totalPaise)} (${paidOnline(o) ? "paid" : "pay on delivery"})`,
  html: layout(s, {
    preheader: `${o.email} ordered ${inr(o.totalPaise)}.`, eyebrow: "New order", title: "A new order to pack.",
    body: facts([["Order", esc(o.id)], ["Customer", esc(o.email)], ["Payment", paidOnline(o) ? "Paid online" : "Pay on delivery"]]) + receipt(o) + button("Open orders", `${s.url}/admin`),
  }),
  text: `New order ${o.id} from ${o.email}\n\n${receiptText(o)}\n\n${s.url}/admin`,
});

export const welcome = (s: Site, name?: string): Msg => ({
  subject: "Welcome to 22° North",
  html: layout(s, { preheader: "Your account is ready.", eyebrow: "Welcome", title: name ? `Welcome, ${name}.` : "Welcome.", body: p("Your account is ready. Save addresses for faster checkout, keep a wishlist and follow every order in one place.") + button("Go to my account", `${s.url}/account`) }),
  text: `Welcome to 22° North. Your account: ${s.url}/account`,
});

// Supabase sends sign-in emails itself. These use its own placeholders; paste each into Supabase → Authentication → Emails.
const link = "{{ .ConfirmationURL }}";
export const authTemplates: Record<string, { subject: string; build: (s: Site) => string }> = {
  "confirm-signup": { subject: "Confirm your 22° North account", build: (s) => layout(s, { preheader: "One tap to confirm your email.", eyebrow: "Confirm your email", title: "Welcome to 22° North.", body: p("Confirm your email address to finish creating your account.") + button("Confirm my email", link) + small("If you did not create an account, you can safely ignore this email.") }) },
  "magic-link": { subject: "Your 22° North sign-in link", build: (s) => layout(s, { preheader: "Your sign-in link. It works once.", eyebrow: "Sign in", title: "Your sign-in link.", body: p("Tap the button to sign in. No password needed. The link works once and expires soon.") + button("Sign in", link) + small("If you did not ask for this, you can safely ignore this email.") }) },
  "reset-password": { subject: "Reset your 22° North password", build: (s) => layout(s, { preheader: "Choose a new password.", eyebrow: "Password reset", title: "Reset your password.", body: p("We received a request to reset your password. Tap the button to choose a new one.") + button("Choose a new password", link) + small("If you did not ask for this, no action is needed. Your password stays the same.") }) },
  "change-email": { subject: "Confirm your new email", build: (s) => layout(s, { preheader: "Confirm the change to your email.", eyebrow: "Email change", title: "Confirm your new email.", body: p("Confirm this address to finish changing the email on your account.") + button("Confirm new email", link) }) },
  "invite": { subject: "You are invited to 22° North", build: (s) => layout(s, { preheader: "Accept your invitation.", eyebrow: "Invitation", title: "You are invited.", body: p("You have been invited to join 22° North.") + button("Accept invitation", link) }) },
};
