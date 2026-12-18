// Plain-language page copy. Items marked DRAFT need owner/legal review before launch.
export type Info = { slug: string; title: string; intro: string; sections: { h: string; p: string[] }[]; facts?: [string, string][] };

export const INFO: Info[] = [
  { slug: "care-and-safety", title: "Care and safety", intro: "A few habits keep every piece lasting longer and burning safely.",
    facts: [["5 mm", "wick trim"], ["4 hours", "longest burn"], ["Never", "unattended"]],
    sections: [
      { h: "Candles", p: ["Trim the wick to 5 mm before each burn. Burn long enough for the wax to melt to the edge, about one hour per 2.5 cm of width. Never leave a flame unattended."] },
      { h: "Incense, dhoop and cones", p: ["Burn on a heatproof holder, away from curtains, paper and children. Keep the room ventilated. Let the ash cool fully before disposing of it."] },
      { h: "Clay decor", p: ["Wipe with a dry cloth. Unglazed clay can mark when wet, so keep it away from standing water."] },
    ] },
  { slug: "shipping-and-returns", title: "Shipping and returns", intro: "We ship across India. DRAFT: rates and times are confirmed once our courier is signed.",
    facts: [["₹599", "ships free"], ["From ₹49", "below that"], ["2–3 days", "to dispatch"], ["7 days", "to return"]],
    sections: [
      { h: "Shipping", p: ["Orders of ₹599 or more ship free. Below that, shipping depends on where you are: ₹49 in our own city, up to ₹99 for far regions, shown at checkout once you enter your pincode. We dispatch within 2 to 3 working days and send tracking by email."] },
      { h: "Pay on delivery", p: ["Cash on delivery is available with an extra handling fee, shown at checkout before you place the order."] },
      { h: "Returns", p: ["If something arrives damaged or wrong, write to hello@22north.in within 7 days with a photo and we will replace or refund it. Because of hygiene and safety, we cannot take back burnt or used items. Full details are on our Returns page."] },
    ] },
  { slug: "returns", title: "Returns", intro: "DRAFT: to be reviewed before launch. If something is not right, we will make it right.",
    facts: [["7 days", "to tell us"], ["Free", "if it is our fault"], ["5–7 days", "refund to show"]],
    sections: [
      { h: "What you can return", p: ["Items that arrive damaged, broken, leaking or different from what you ordered. Tell us within 7 days of delivery."] },
      { h: "What we cannot take back", p: ["Candles, incense, dhoop and cones that have been burnt, opened or used, because of hygiene and safety. Items damaged after delivery, and custom or sale items marked final, are also not returnable."] },
      { h: "How to start a return", p: ["Write to hello@22north.in with your order number (it looks like 22N-XXXXXXXX), a short note on the problem, and clear photos of the item and the packaging. Keep the original box until we reply."] },
      { h: "What happens next", p: ["We reply within 2 working days. If the claim is approved we either send a replacement at no cost, or refund you. For items that must come back, we arrange the pickup from your address and you pay nothing."] },
      { h: "Refunds", p: ["Approved refunds go to the original payment method and usually show up in 5 to 7 working days. For cash on delivery orders we refund by bank transfer once you share your details. Shipping is refunded only when the problem was ours. The cash on delivery fee is not refunded."] },
      { h: "Cancelling before dispatch", p: ["You can cancel an order that has not shipped by writing to hello@22north.in. We refund it in full."] },
    ] },
  { slug: "refunds", title: "Refunds", intro: "DRAFT: timelines depend on the payment provider.",
    sections: [{ h: "How refunds work", p: ["Approved refunds go back to the original payment method. Online payments usually take 5 to 7 working days to show up. For cash on delivery orders we refund by bank transfer once you share your details."] }] },
  { slug: "privacy-policy", title: "Privacy policy", intro: "DRAFT: to be reviewed against India's Digital Personal Data Protection Act before launch.",
    sections: [
      { h: "What we collect", p: ["Your name, email, phone number and delivery address, only to take and deliver your order and to contact you about it."] },
      { h: "Who sees it", p: ["Our payment provider (we never see or store your card details), our courier, and our database host. We do not sell your data."] },
      { h: "Your choices", p: ["Write to hello@22north.in to see, correct or delete your data. We keep order records for as long as tax law requires."] },
    ] },
  { slug: "terms", title: "Terms of sale", intro: "DRAFT: to be reviewed before launch.",
    sections: [{ h: "Orders and prices", p: ["All prices are in Indian rupees and include applicable taxes. An order is confirmed once payment succeeds or, for cash on delivery, once we confirm it by email. We may cancel and refund an order if an item is out of stock."] }] },
  { slug: "cookies", title: "Cookies and storage", intro: "We keep this to the minimum.",
    sections: [{ h: "What we store", p: ["Your cart and sound preference are saved in your browser so they are there when you return. We use no advertising or tracking cookies."] }] },
];
