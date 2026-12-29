// Search-engine markup (schema.org JSON-LD). Pure functions, so they can be tested without a server.
export const SITE = process.env.NEXT_PUBLIC_SITE_URL ?? "https://22north-website.vercel.app";
export const abs = (u: string) => (u.startsWith("http") ? u : SITE + u);
/** Safe to put inside a <script> tag. */
export const ldString = (o: unknown) => JSON.stringify(o).replace(/</g, "\\u003c");

type Zones = { A: number; B: number; C: number; D: number; E: number };
type Ship = { freeShippingRupees: number; zoneRupees: Zones };

export function organizationLd(opts: { email?: string; phone?: string; sameAs?: string[] } = {}) {
  const phone = opts.phone && !opts.phone.startsWith("[") ? opts.phone : undefined;
  const contact = opts.email || phone ? { contactPoint: { "@type": "ContactPoint", contactType: "customer support", areaServed: "IN", availableLanguage: ["en"], ...(opts.email ? { email: opts.email } : {}), ...(phone ? { telephone: phone } : {}) } } : {};
  return {
    "@context": "https://schema.org", "@type": "OnlineStore", "@id": `${SITE}/#organization`, name: "22° North", url: SITE, logo: `${SITE}/icon-512.png`,
    description: "Incense, dhoop, candles and home decor, made by hand in small batches in India.",
    ...(opts.sameAs?.length ? { sameAs: opts.sameAs } : {}), ...contact,
    hasMerchantReturnPolicy: returnPolicyLd(),
  };
}
export const websiteLd = () => ({ "@context": "https://schema.org", "@type": "WebSite", "@id": `${SITE}/#website`, name: "22° North", url: SITE, publisher: { "@id": `${SITE}/#organization` },
  potentialAction: { "@type": "SearchAction", target: { "@type": "EntryPoint", urlTemplate: `${SITE}/search?q={search_term_string}` }, "query-input": "required name=search_term_string" } });

export const breadcrumbLd = (items: { name: string; path: string }[]) => ({ "@context": "https://schema.org", "@type": "BreadcrumbList",
  itemListElement: items.map((it, i) => ({ "@type": "ListItem", position: i + 1, name: it.name, item: abs(it.path) })) });

/** Returns are for damaged or wrong items only (see the Returns page), so the window is short and the shop pays. */
export const returnPolicyLd = () => ({ "@type": "MerchantReturnPolicy", applicableCountry: "IN", returnPolicyCategory: "https://schema.org/MerchantReturnFiniteReturnWindow", merchantReturnDays: 7,
  returnMethod: "https://schema.org/ReturnByMail", returnFees: "https://schema.org/FreeReturn", merchantReturnLink: `${SITE}/returns` });

/** What the shopper pays for delivery on this price: free above the threshold, otherwise the cheapest zone rate. */
export const shippingLd = (priceRupees: number, s: Ship) => {
  const value = priceRupees >= s.freeShippingRupees ? 0 : Math.min(...Object.values(s.zoneRupees));
  return { "@type": "OfferShippingDetails", shippingRate: { "@type": "MonetaryAmount", value, currency: "INR" }, shippingDestination: { "@type": "DefinedRegion", addressCountry: "IN" },
    deliveryTime: { "@type": "ShippingDeliveryTime", handlingTime: { "@type": "QuantitativeValue", minValue: 2, maxValue: 3, unitCode: "DAY" }, transitTime: { "@type": "QuantitativeValue", minValue: 3, maxValue: 7, unitCode: "DAY" } } };
};

export function offerLd(url: string, range: { from: number; to?: number; varies: boolean }, s: Ship, inStock = true) {
  const availability = inStock ? "https://schema.org/InStock" : "https://schema.org/OutOfStock";
  const common = { priceCurrency: "INR", availability, hasMerchantReturnPolicy: returnPolicyLd() };
  if (range.varies) return { "@type": "AggregateOffer", url, ...common, lowPrice: range.from, highPrice: range.to ?? range.from, shippingDetails: shippingLd(range.from, s) };
  return { "@type": "Offer", url, ...common, price: range.from, shippingDetails: shippingLd(range.from, s) };
}

/** Question-and-answer markup. AI assistants and search engines quote these answers directly. */
export const faqLd = (faq: { q: string; a: string }[]) => ({ "@context": "https://schema.org", "@type": "FAQPage",
  mainEntity: faq.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })) });
