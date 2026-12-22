// Plain-language page copy. The BIZ fields below are filled in by the owner before launch; anything still in [square brackets] is missing.
const UPDATED = "Last updated 22 December 2026.";
// Set NEXT_PUBLIC_BIZ_NAME / _ADDRESS / _GSTIN / _OFFICER / _EMAIL / _PHONE in Vercel; until then the [bracketed] placeholders show.
const BIZ = {
  name: process.env.NEXT_PUBLIC_BIZ_NAME || "[Registered business name]", // the legal entity on your GST registration or shop licence
  address: process.env.NEXT_PUBLIC_BIZ_ADDRESS || "[Registered business address]",
  gstin: process.env.NEXT_PUBLIC_BIZ_GSTIN || "[GSTIN, if registered]",
  officer: process.env.NEXT_PUBLIC_BIZ_OFFICER || "[Grievance Officer name]",
  email: process.env.NEXT_PUBLIC_BIZ_EMAIL || "hello@22north.in",
  phone: process.env.NEXT_PUBLIC_BIZ_PHONE || "[Support phone number]",
};
export type Info = { slug: string; title: string; intro: string; sections: { h: string; p: string[] }[]; facts?: [string, string][] };

export const INFO: Info[] = [
  { slug: "care-and-safety", title: "Care and safety", intro: "A few habits keep every piece lasting longer and burning safely.",
    facts: [["5 mm", "wick trim"], ["4 hours", "longest burn"], ["Never", "unattended"]],
    sections: [
      { h: "Candles", p: ["Trim the wick to 5 mm before each burn. Burn long enough for the wax to melt to the edge, about one hour per 2.5 cm of width. Never leave a flame unattended."] },
      { h: "Incense, dhoop and cones", p: ["Burn on a heatproof holder, away from curtains, paper and children. Keep the room ventilated. Let the ash cool fully before disposing of it."] },
      { h: "Clay decor", p: ["Wipe with a dry cloth. Unglazed clay can mark when wet, so keep it away from standing water."] },
    ] },
  { slug: "shipping-and-returns", title: "Shipping and delivery", intro: "We ship across India. " + UPDATED,
    facts: [["₹599", "ships free"], ["Shown", "before you pay"], ["2–3 days", "to dispatch"], ["3–7 days", "to deliver"]],
    sections: [
      { h: "Where we deliver", p: ["We deliver to most pincodes in India through courier partners such as Delhivery. Enter your pincode at checkout and we tell you straight away whether we can deliver there. We do not ship outside India yet."] },
      { h: "Delivery charges", p: ["Orders of ₹599 or more ship free. Below that, we charge what the courier charges to carry your parcel to your pincode, including GST, rounded up to the next rupee. It depends on the parcel's weight and how far away you are, and it is shown at checkout before you pay. If a courier price is not available at that moment, we use a standard rate for your area instead."] },
      { h: "Dispatch and delivery time", p: ["We pack and hand over every order within 2 to 3 working days. Once it ships, delivery usually takes 3 to 7 working days depending on where you are. Remote areas can take longer. These are estimates, not promises, and delays from the courier, weather or public holidays are outside our control."] },
      { h: "Tracking", p: ["When your order ships we email you a tracking number. You can also look it up on our Track page with your order number and email."] },
      { h: "Cash on delivery", p: ["Cash on delivery is available on most pincodes for an extra ₹40, shown at checkout. On a first order it is available up to ₹1,000. Please keep the exact amount ready. If a cash on delivery parcel is refused or not accepted after repeated attempts, it returns to us, and we may ask for online payment on your next order."] },
      { h: "If delivery fails", p: ["The courier makes up to three attempts. If the address is wrong or incomplete, or nobody can be reached, the parcel is returned to us. We will write to you, and can send it again once you confirm the address. Re-shipping after a failed delivery that was not our fault may carry the shipping charge again."] },
      { h: "Damaged or missing parcels", p: ["Please check the parcel when it arrives. If it is damaged, opened, or not delivered, write to " + BIZ.email + " within 7 days with your order number and photos, and we will put it right. See our Returns page."] },
    ] },
  { slug: "returns", title: "Returns", intro: "If something is not right, we will make it right. " + UPDATED,
    facts: [["7 days", "to tell us"], ["Free", "if it is our fault"], ["5–7 days", "refund to show"]],
    sections: [
      { h: "What you can return", p: ["Items that arrive damaged, broken, leaking, defective or different from what you ordered. Tell us within 7 days of delivery."] },
      { h: "What we cannot take back", p: ["Candles, incense, dhoop and cones that have been burned, opened or used, because of hygiene and safety. Items damaged after delivery, and items marked final sale, are also not returnable. We do not accept returns because you changed your mind about a scent, as scent is personal and we cannot resell opened products."] },
      { h: "How to start a return", p: ["Use the Start a return form on this page, or write to " + BIZ.email + " with your order number (it looks like 22N-XXXXXXXX), a short note on the problem, and clear photos of the item and the packaging. Keep the original box until we reply."] },
      { h: "What happens next", p: ["We reply within 2 working days. If we approve your request we either send a replacement at no cost or refund you. If an item has to come back to us, we arrange the pickup from your address and you pay nothing."] },
      { h: "Refunds", p: ["See our Cancellation and refunds page for how and when your money comes back."] },
    ] },
  { slug: "refunds", title: "Cancellation and refunds", intro: "How cancelling an order and getting your money back works. " + UPDATED,
    facts: [["Free", "cancel before dispatch"], ["5–7 days", "online refunds"], ["2 days", "we reply"]],
    sections: [
      { h: "Cancelling an order", p: ["You can cancel any order that has not shipped. Write to " + BIZ.email + " with your order number as soon as you can. We refund it in full. Once an order has shipped it can no longer be cancelled, but you can still use our Returns policy if there is a problem with it."] },
      { h: "If we cancel", p: ["We may cancel an order if an item is out of stock, if we cannot deliver to your pincode, or if we suspect a payment problem. You are refunded in full, and we write to tell you why."] },
      { h: "How refunds are paid", p: ["Refunds for online payments go back to the same card, UPI or bank account you paid from, through our payment partner Razorpay. They usually reach you in 5 to 7 working days after we approve them, and your bank may take a little longer to show them."] },
      { h: "Cash on delivery refunds", p: ["If you paid cash on delivery and are owed a refund, we pay it by bank transfer or UPI once you send us your details."] },
      { h: "What is refunded", p: ["The price of the item, and delivery charges when the problem was ours (a damaged, wrong or missing item, or an order we cancel). The cash on delivery fee is refunded only when we cancel the order."] },
      { h: "Failed or double payments", p: ["If money left your account but you got no order confirmation, or you were charged twice, write to us with the payment reference. Any amount that was taken in error is refunded within 5 to 7 working days."] },
    ] },
  { slug: "privacy-policy", title: "Privacy policy", intro: "What we collect, why, and the choices you have. " + UPDATED,
    sections: [
      { h: "Who we are", p: [BIZ.name + " runs 22° North and is responsible for your personal data under India's Digital Personal Data Protection Act, 2023 and the Information Technology Act, 2000. Questions about your data go to " + BIZ.email + "."] },
      { h: "What we collect", p: ["When you order: your name, email, phone number and delivery address, what you bought, and how you paid. When you create an account: your email. When you use the site: basic technical information such as your browser and the pages you visit, to keep the site working and secure. We never see or store your card, UPI PIN or net banking details. Those go straight to our payment partner."] },
      { h: "Why we use it", p: ["To take and deliver your order, send you order emails (confirmation, shipping and delivery), give you tracking, handle returns and refunds, keep tax and accounting records, prevent fraud, and answer your questions. We rely on your consent and on what is needed to complete the order. If you tick “Email me once if I leave something in my bag” at checkout and leave without ordering, we send you one reminder about your cart. We only save your cart for this if you tick it, every such email has an unsubscribe link, and we delete the saved cart after 3 days. For cash on delivery we send a one-time code to your phone to confirm it is yours. We do not use your details for advertising and we do not send marketing email unless you ask us to."] },
      { h: "Who we share it with", p: ["Only the services we need to run the shop: Razorpay (payments), Delhivery and any other courier we use (delivery, which needs your name, phone and address), Supabase (our database), Resend (email), MSG91 (the one-time code for cash on delivery), Sentry (error reports, which carry no personal details), Adobe Fonts (the typefaces on this site, which receives your browser's IP address and the page's address when it loads) and Vercel (website hosting and basic visit statistics). They may only use your data to provide their service to us. We may also share information when the law requires it. We do not sell your data."] },
      { h: "How long we keep it", p: ["Order and payment records are kept for as long as tax and accounting law requires, currently up to 6 years. Other details, such as an account with no orders, are deleted when you ask or when we no longer need them."] },
      { h: "Your rights", p: ["You can ask us to show you the data we hold, correct it, or delete it, withdraw your consent, nominate someone to act for you, and complain about how we handled your data. Write to " + BIZ.email + ", and we reply within 7 days. Deleting data we must keep by law, such as invoices, will wait until the legal period ends."] },
      { h: "Children", p: ["The shop is for adults. We do not knowingly collect data from anyone under 18 without a parent or guardian's permission."] },
      { h: "Security", p: ["Our site uses HTTPS, our payment partner handles all card and UPI details, and access to orders is limited to our team. No system is perfectly safe, so if we find a breach that affects you we will tell you and the authorities as the law requires."] },
      { h: "Changes and complaints", p: ["If we change this policy we update the date at the top. If you are not satisfied with our answer, you can contact our Grievance Officer (see the Grievance page) and, after that, the Data Protection Board of India."] },
    ] },
  { slug: "terms", title: "Terms of sale", intro: "The rules for using this site and buying from us. " + UPDATED,
    sections: [
      { h: "About these terms", p: ["This site is run by " + BIZ.name + ", " + BIZ.address + ", GSTIN " + BIZ.gstin + ". By placing an order you agree to these terms, our Privacy policy, and our Shipping, Returns and Cancellation and refunds policies."] },
      { h: "Products", p: ["Our candles, incense, dhoop and decor are handmade in small batches, so colour, shape, scent strength and burn time vary slightly from piece to piece and from the photos. That is part of what handmade means, and it is not a defect."] },
      { h: "Prices and payment", p: ["All prices are in Indian rupees and include GST. Delivery charges and any cash on delivery fee are shown at checkout before you pay. You can pay online by card, UPI or net banking through Razorpay, or choose cash on delivery where it is offered. We may change prices at any time, but an order you have placed keeps the price you saw."] },
      { h: "Your order", p: ["An order is confirmed once your payment succeeds or, for cash on delivery, once we confirm it by email. We may cancel and fully refund an order if an item is out of stock, if a price was shown in error, if we cannot deliver to you, or if we suspect fraud."] },
      { h: "Using products safely", p: ["Candles and incense involve flame and heat. Follow the instructions on our Care and safety page, never leave a burning product unattended, and keep them away from children, pets and anything flammable. We are not responsible for harm caused by use against these instructions."] },
      { h: "Your account", p: ["You do not need an account to buy. If you create one, you are responsible for keeping access to your email safe. Please give accurate details, and do not misuse the site."] },
      { h: "Our content", p: ["The photos, text, designs and logo on this site belong to us. Please do not copy or reuse them without our written permission."] },
      { h: "Our responsibility", p: ["We take care to deliver what you ordered. To the extent the law allows, our liability for any order is limited to the amount you paid for it. Nothing in these terms limits your rights under the Consumer Protection Act, 2019."] },
      { h: "Governing law", p: ["These terms follow the laws of India. Any dispute that we cannot settle by talking is subject to the courts at Mumbai, Maharashtra."] },
      { h: "Changes and contact", p: ["We may update these terms, and the version in force when you order applies to that order. Write to us at " + BIZ.email + " with any question."] },
    ] },
  { slug: "cookies", title: "Cookies and storage", intro: "We keep this to the minimum. " + UPDATED,
    sections: [
      { h: "What we store", p: ["Your cart, your sound and lights preferences, and your last order details for the order page are saved in your browser so they are there when you return. Your name, phone and address are saved there only if you tick “Remember my details on this device” at checkout. If you sign in, a sign-in token is stored so you stay signed in."] },
      { h: "What we do not use", p: ["We use no advertising or tracking cookies unless you accept them in the cookie banner; if you do, Meta or Google measurement tags may load, and you can change your mind by clearing this site's data in your browser. We also use Vercel Analytics, which counts visits without cookies or personal profiles. Our payment partner and hosting provider may set cookies of their own that are needed to process payments securely and to keep the site running."] },
      { h: "Your choices", p: ["You can clear this information at any time from your browser settings. Your cart will then be empty and you will be signed out."] },
    ] },
  { slug: "grievance", title: "Grievance redressal", intro: "How to reach us with a complaint, and what to expect. " + UPDATED,
    facts: [["2 days", "we acknowledge"], ["30 days", "to resolve"]],
    sections: [
      { h: "Grievance Officer", p: ["Name: " + BIZ.officer, "Business: " + BIZ.name + ", " + BIZ.address, "Email: " + BIZ.email, "Phone: " + BIZ.phone + ", Monday to Saturday, 10am to 6pm"] },
      { h: "What we do", p: ["Write to the Grievance Officer with your order number and what went wrong. We acknowledge your complaint within 2 working days and aim to resolve it within 30 days. We tell you what we decided and why."] },
      { h: "If you are still not satisfied", p: ["You can raise the matter with the National Consumer Helpline at 1915 or consumerhelpline.gov.in, or file a complaint with your District Consumer Disputes Redressal Commission."] },
    ] },
];
