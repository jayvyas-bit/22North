---
register: brand
---

# PRODUCT

## What it is
22 North is an Indian e-commerce brand selling premium candles, incense, dhoop and home decor. Handmade, ritual-minded, quiet. Production: https://22north-website.vercel.app. App code: `website/` (Next.js, modified; read `website/AGENTS.md` before writing Next code).

## Users
Indian shoppers, mostly on phones (over half of traffic), buying for themselves or as gifts. They want to feel the product and trust the brand, then pay quickly (Razorpay, UPI, cash on delivery). Gifting and weddings are a real second audience.

## Tone
Composed, warm, direct. Short sentences. Aesop-like restraint: say less, say it plainly. Never salesy, never "AI polished".

## Strategic principles
1. The product and the studio photography carry the page; UI stays out of the way.
2. State each fact once, where the decision happens. No repeated contact details or policies.
3. Never invent reviews, photos, addresses, phone numbers, hours or product data on the live site. If a fact is missing, leave the slot out and ask.
4. Mobile first. Check phone width before calling anything done.
5. Copy Blinkit's patterns (speed, clarity of checkout) but never its colours or identity.

## Anti-references
- Generic Shopify-template look, identical card grids, SaaS marketing patterns.
- Loud discount-bazaar styling.
- Gold accents, gradients, glassmorphism, pill buttons, drop shadows.

## Hard copy rules
No em dashes. No eyebrow or kicker labels. No filler intros that repeat the heading.

## Working rules for any agent
- Design process: look at the rendered result before judging it, research references, use the design skills, and judge balance, hierarchy and rhythm. Do not lay out from a list.
- Verify on production unless the user explicitly allows local. Never claim fixed without checking.
- Never place real orders, trigger real SMS, save to live admin data or upload to production storage.
- Push only when the user says "push". No PR unless asked.
- Leave other sessions' uncommitted files alone (`website/package.json`, `package-lock.json`, `.github/`, `website/g.html`, `website/public/_dir/`). Never commit the auto-generated `AGENTS.md`.
