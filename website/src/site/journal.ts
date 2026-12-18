import type { Info } from "./info-pages";
// Journal posts. Plain, useful writing about using and caring for the things we make. Add a post here and it appears at /journal.
export type Post = Info & { date: string };
export const POSTS: Post[] = [
  { slug: "how-to-burn-dhoop", date: "2026-12-10", title: "How to burn dhoop", intro: "Dhoop is the oldest way to scent a room. Here is how to light it so it smells the way it should.",
    sections: [
      { h: "Start with a charcoal disc or a hot holder", p: ["Most dhoop is a soft, resin-rich mixture. It needs gentle heat from below rather than a flame. Light a charcoal disc until it is grey on the surface, then set it in a heatproof holder lined with a little sand or ash."] },
      { h: "A little goes a long way", p: ["Place one small piece on the disc. Wait a minute and the smoke will rise. If it smells sharp or bitter, the disc is too hot. Lift the dhoop off for a moment, or use a smaller piece."] },
      { h: "Ventilate and finish safely", p: ["Keep a window slightly open and the holder away from curtains and paper. Let everything cool completely before you tip out the ash, and never leave it burning while you are out."] },
    ] },
  { slug: "candle-care", date: "2026-12-12", title: "Getting the most from a candle", intro: "Three habits make a candle last longer, burn cleaner and smell better.",
    sections: [
      { h: "Let the first burn reach the edge", p: ["On the first burn, let the wax melt all the way to the rim of the vessel. This stops the candle tunnelling down the middle on later burns. That usually takes about one hour for every 2.5 cm of width."] },
      { h: "Trim the wick", p: ["Trim the wick to about 5 mm before every burn. A short wick gives a steady flame and less soot."] },
      { h: "Put it out gently", p: ["Snuff the flame or dip the wick into the wax and lift it back up, rather than blowing it out. It makes less smoke and keeps the wick straight for next time."] },
    ] },
  { slug: "incense-or-dhoop", date: "2026-12-15", title: "Incense sticks, cones or dhoop?", intro: "They all scent a room with smoke, but they suit different moments.",
    sections: [
      { h: "Incense sticks", p: ["The easiest to use. Light the tip, let the flame go out and the stick smoulders by itself for a steady, light scent. Good for every day."] },
      { h: "Cones", p: ["Shorter and denser than sticks. They give a stronger burst of fragrance in a smaller space, such as a study or a bathroom."] },
      { h: "Dhoop", p: ["The richest and most traditional. It suits rituals, evenings and larger rooms. It takes a little more care to light than a stick, so choose it when you want the ceremony."] },
    ] },
];
