# Design rules for 22° North

- **No orphans.** Never leave a single word alone on the last line of a heading or paragraph. Headings use `text-wrap: balance`, body text uses `text-wrap: pretty` (set in `website/src/ui/tokens.css` and the canvas `navbar.css`). For short text where that is not enough, keep the last two words together with a non-breaking space.
- No eyebrows (small uppercase labels above headings).
- The footer's left column stays empty.
- Light boards are light; the dark hero appears only in night mode.
