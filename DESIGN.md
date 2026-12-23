# DESIGN

Source of truth is the code: `website/src/site/*.css`, `website/src/ui`. Keep this file in step with it.

## Themes
- **Lights off** (default, key `22n-lights` = "0"): umber background, cream ink. This is the "dark mode". It is a site toggle, not `prefers-color-scheme`.
- **Lights on** ("1"): cream background, navy ink.
- Page scopes: `.cx-night` on `.cx` pages (set by `PageChrome`), `pp-night` on the product page. In night mode `--navy` becomes cream, `--bg` umber, `--line` `rgba(243,233,214,.22)`. Always check both themes.

## Colour
Tinted neutrals only: warm umber, cream, navy. No `#000` or `#fff`. No gold accent. Inputs in Lights off are bright cream and read harsh; dim them if touched.

## Type
Display: Redmarsh (headings, large numbers). Body: the site's sans (Typekit `transat`). Strong scale contrast between h1/h2 and body; body lines max 65 to 75ch.

## Shape and surface
- 4px radius everywhere. No pills.
- 1px navy-tinted outlines, used sparingly. Prefer spacing over rules.
- No shadows, no gradients, no glass, no nested cards.

## Layout and rhythm
- Vary spacing between sections; no equal gaps everywhere.
- Two-column blocks must end level: let the image fill the height of the taller sibling instead of fixing both heights.
- Large calm headings, left-aligned (centred only on the FAQ heading), with generous space above.
- Avoid repeating the same icon+title+text card.

## Motion
Ease-out exponential, no bounce, never animate layout properties. Page shutter (`PageShutter.tsx`, 6 pillars) plays on forward navigation; skipped on task pages (checkout, orders, account, track, search) and under reduced motion.

## Components
Home hero (`website/src/site/hero/PaperHero.tsx`): headline plus one painted picture of three people carrying CANDLES / INCENSE / HOME OBJECTS signs (`public/hero/people.webp`, transparent, trimmed so the feet sit exactly on the bottom edge of the first screen at every size). No tags or pills over it. Two faint ink-coloured loops (13% opacity, same curves as the reference) sit behind it at the edges. On first load the hero reveals in order: headline lines rise out of a mask, the people fade up, the loops draw in. Reduced motion shows the final state.

Below the hero, by explicit request to match the reference: an orange `#FF5400` ribbon (`Ribbon.tsx`) that draws in once and carries white text drifting along its curve, then a pinned scroll-scrubbed "A bit about us" paragraph (`AboutScrub.tsx`) whose letters light up orange and settle to ink, with three orange pill tags. These are deliberate exceptions to the no-pill and no-eyebrow rules.

UI kit in `website/src/ui` (`Button`, `TextField`). Navbar icon pills are 44px line icons (1.6 stroke, round caps) with visually hidden labels. Wishlist heart must stay visible in both themes.

## Imagery
Studio and product photography from `website/public/assets/`. Prefer calm, warm, neutral frames (e.g. `clay-shelves`) over busy saturated ones. Always give alt text.

## Contact page (current)
Picture (transparent cutout) fills the left 40% column top to bottom (cover on wide screens, whole picture below 1200px). Right column: left-aligned heading and one-line subheading, then the form: four equal topic chips, name and email side by side, a short message box (about 96px, grows as you type), send. No layout shift between topics. Details row below: email and hours, plus the support phone (defaults to +91 97699 47236, override with `NEXT_PUBLIC_PHONE`) and studio only if `NEXT_PUBLIC_STUDIO_ADDRESS` is set. Then the FAQ as its own full-screen section (100vh on screens 900px wide and up): a centred heading, three topic tabs with a sliding highlight, and that topic's numbered questions as a list. Only one answer is open at a time, under its question; clicking the open one closes it. Arrow keys move between tabs and questions. From 1500px up the picture and form become a centred pair (480px and 760px columns) and the whole picture shows, so nothing is cropped. On screens 900px wide and up the picture, form and details row fill the first screen (100vh); from 1500px up the picture and form scale with the screen height (picture about 0.85 of the free height wide, form up to 900px), with little padding above and below; the details tiles span the picture's left edge to the form's right edge. Form groups get more space as the screen gets taller. The form saves the chosen topic (column `topic`, migration 0034) and the server caps messages at 3800 characters; a filled honeypot gets a fake success and nothing is saved. On phones: heading, form, picture, details, FAQ.
