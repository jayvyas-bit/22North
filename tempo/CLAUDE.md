# Design rules for 22° North

- **No orphans.** Never leave a single word alone on the last line of a heading or paragraph. Headings use `text-wrap: balance`, body text uses `text-wrap: pretty` (set in `website/src/ui/tokens.css` and the canvas `navbar.css`). For short text where that is not enough, keep the last two words together with a non-breaking space.
- No eyebrows (small uppercase labels above headings).
- The footer's left column stays empty.
- Light boards are light; the dark hero appears only in night mode.

## Design preferences

### Components & patterns
- Taps answer back: pressed buttons dip (scale .97, 60ms) and confirm the action with a small note such as "Added". Shoppers never wonder if it worked.
- Fix errors as they leave the field: flag a bad email the moment the field is left and clear it once fixed. No per-keystroke errors. Use the shared `TextField` (`website/src/ui/TextField.tsx`).
- Show the full price early: delivery cost, COD fee and GST sit under Add to cart and in the cart. Never write "worked out at checkout".
- Guest checkout first: never require an account. Say "No account needed" in the cart and at checkout; start checkout with email and mobile only.
- The 404 page is a small candle game and always keeps a clear way back to the collection.
- One CTA colour sitewide: every primary button is solid navy with the same hover (a slight darkening). No ember, outline or other colour for a primary action.
- One main action per page: a single solid button; every other action on the page is outlined (ghost) or a text link. No homepage slider.

### Layout, speed and consistency
- One spacing scale: gaps use only 4, 8, 12, 16, 24, 32, 48, 72px. Two fonts only (Redmarsh, transat). One button style per role.
- Fast feels expensive: lazy-load below-the-fold images, mark the hero image high priority, keep product images compressed, avoid multi-hundred-KB PNGs.
- Site and canvas stay in sync: mirror every change in `website/src/site` into the canvas copy (TSX and CSS) and check it with `canvas_screenshot`.

### Copy and workflow
- Never quote unverified stats from reference decks (Baymard, Deloitte, "42% faster") on the site or in docs.
- Avoid the AI-slop list: arrows on buttons, dots between words, eyebrows, one italic word, sparkles, everything in a card, the word "quiet", numbered sections, pulsing green dots, blurry glows, Instrument Serif, coloured left borders, three icon cards in a row, pills above the headline, the word "real", made-up stats, two-word sentences, sections fading on scroll.
- Commit in small steps but push once per batch of work: the Vercel free plan rate-limits builds.
