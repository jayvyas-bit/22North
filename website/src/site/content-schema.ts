import { z } from "zod";
import { INFO, type Info } from "./info-pages";

// What the owner can edit on the site without code. Everything has a built-in default; the database only stores what was changed.
const text = (max: number) => z.string().trim().max(max);
const Link = z.string().trim().max(200).refine((v) => v === "" || /^\/(?!\/)[\w\-./?=&#%]*$/.test(v) || /^https:\/\/[^\s]+$/.test(v), "link");

export const Announcement = z.object({ on: z.boolean(), text: text(120), link: Link }).strict();
export const Hero = z.object({ headline: text(80).min(1), subline: text(220).min(1) }).strict();
export const FaqItem = z.object({ q: text(160).min(1), a: text(1500).min(1) }).strict();
export const PolicySection = z.object({ h: text(80).min(1), p: text(4000).min(1) }).strict(); // p: paragraphs separated by a blank line
export const Policy = z.object({ intro: text(400).min(1), sections: z.array(PolicySection).min(1).max(14) }).strict();

export const SiteContentSchema = z.object({
  announcement: Announcement.optional(),
  hero: Hero.optional(),
  faq: z.array(FaqItem).max(30).optional(),
  policies: z.record(z.string(), Policy).optional(),
}).strict();
export type SiteContent = z.infer<typeof SiteContentSchema>;
export type FaqEntry = z.infer<typeof FaqItem>;
export type PolicyEntry = z.infer<typeof Policy>;
export type Resolved = { announcement: z.infer<typeof Announcement>; hero: z.infer<typeof Hero>; faq: FaqEntry[]; policies: Record<string, PolicyEntry> };

export const POLICY_SLUGS = INFO.map((i) => i.slug);
export const policyDefault = (i: Info): PolicyEntry => ({ intro: i.intro, sections: i.sections.map((s) => ({ h: s.h, p: s.p.join("\n\n") })) });

export const DEFAULT_FAQ: FaqEntry[] = [
  { q: "How long does delivery take?", a: "We pack every order within 2 to 3 working days. After it ships, delivery usually takes 3 to 7 working days depending on your pincode." },
  { q: "Is shipping free?", a: "Orders of ₹599 or more ship free. Below that, we charge the courier's price for your pincode and parcel weight, shown at checkout before you pay." },
  { q: "Do you offer cash on delivery?", a: "Yes, on most pincodes, for a small extra fee shown at checkout (on a first order, up to ₹1,000). Enter your pincode at checkout to check." },
  { q: "Can I return a candle or incense I do not like?", a: "Burnt or opened products cannot be returned for hygiene and safety. If something arrives damaged or wrong, write to us within 7 days and we will put it right." },
  { q: "How do I track my order?", a: "We email you a tracking number when your order ships. You can also use the Track page with your order number and email." },
  { q: "How do I look after my candle?", a: "Trim the wick to 5 mm before each burn, let the wax melt to the edge, and never leave a flame unattended." },
];
export const DEFAULT_CONTENT: Resolved = {
  announcement: { on: false, text: "Free shipping on orders of ₹599 or more", link: "" },
  hero: { headline: "Light something\nslowly.", subline: "Incense, dhoop, candles and home decor, made by hand in small batches in India." },
  faq: DEFAULT_FAQ,
  policies: Object.fromEntries(INFO.map((i) => [i.slug, policyDefault(i)])),
};

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/** Stored overrides + defaults. A section that fails validation is ignored (defaults show) so one bad edit never breaks the site. */
export function resolveContent(stored: unknown): Resolved {
  const o = (stored && typeof stored === "object" ? stored : {}) as Record<string, unknown>;
  const a = Announcement.safeParse(o.announcement), h = Hero.safeParse(o.hero), f = z.array(FaqItem).max(30).safeParse(o.faq);
  const pol: Record<string, PolicyEntry> = { ...DEFAULT_CONTENT.policies };
  if (o.policies && typeof o.policies === "object") for (const [slug, v] of Object.entries(o.policies)) { const p = Policy.safeParse(v); if (p.success && POLICY_SLUGS.includes(slug)) pol[slug] = p.data; }
  return { announcement: a.success ? a.data : DEFAULT_CONTENT.announcement, hero: h.success ? h.data : DEFAULT_CONTENT.hero, faq: f.success ? f.data : DEFAULT_CONTENT.faq, policies: pol };
}

/** What to store: only the sections that differ from the built-in wording, so later improvements to the defaults still reach the shop. */
export function overridesOf(full: Resolved): SiteContent {
  const out: SiteContent = {};
  if (!same(full.announcement, DEFAULT_CONTENT.announcement)) out.announcement = full.announcement;
  if (!same(full.hero, DEFAULT_CONTENT.hero)) out.hero = full.hero;
  if (!same(full.faq, DEFAULT_CONTENT.faq)) out.faq = full.faq;
  const pol = Object.fromEntries(Object.entries(full.policies).filter(([k, v]) => !same(v, DEFAULT_CONTENT.policies[k])));
  if (Object.keys(pol).length) out.policies = pol;
  return out;
}

/** A policy page with the owner's wording applied. Facts (the little number tiles) stay as built. */
export function applyPolicy(info: Info, c: Resolved): Info {
  const p = c.policies[info.slug];
  return p ? { ...info, intro: p.intro, sections: p.sections.map((s) => ({ h: s.h, p: s.p.split(/\n\s*\n/).map((x) => x.trim()).filter(Boolean) })) } : info;
}
export const faqAsInfo = (faq: FaqEntry[]): Info => ({ slug: "faq", title: "Questions", intro: "Quick answers to what people ask us most.", sections: faq.map((f) => ({ h: f.q, p: f.a.split(/\n\s*\n/).map((x) => x.trim()).filter(Boolean) })) });
