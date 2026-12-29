// Product detail content. Placeholder copy and prices until the catalogue moves to the database.
export type Detail = {
  id: string; slug: string; name: string; title: string; type: string; tagline: string; price: number; size: string; sku?: string; weightG?: number; // packed weight in grams, used for the courier
 
  scentPrices?: Record<number, number>; // rupees for a fragrance that costs more or less than `price`; a fragrance not listed here uses `price`
  scents: number[]; // fragrance ids offered (index into the page's SCENTS); empty = no fragrance choice
  gallery: { src: string; alt: string; label: string; contain?: boolean; video?: string }[]; // `video` is an optional looping clip; `src` stays the poster and the still used in the cart and tiles
  cartImg: string; cartContain?: boolean; editorial: string; editorialAlt: string;
  specs: [string, string][]; story: [string, string]; notesLabel: string; notes: string | Record<number, string>; // a single line, or one line per fragrance id
  note: string; burnLabel: string; rituals: string[]; tag?: string; colour?: string; // shown on the collection tile
  burn: [string, string]; care: [string, string];
};
/** Rupees for one fragrance of a product: its own price when set, else the product price. */
export const priceFor = (d: Pick<Detail, "price" | "scentPrices">, scent: number): number => d.scentPrices?.[scent] ?? d.price;
/** The lowest price across the offered fragrances, and whether they differ (for "From ₹X" on tiles and search). */
export const priceRange = (d: Pick<Detail, "price" | "scentPrices" | "scents">): { from: number; to: number; varies: boolean } => {
  const all = (d.scents.length ? d.scents : [0]).map((sc) => priceFor(d, sc)), from = Math.min(...all), to = Math.max(...all);
  return { from, to, varies: from !== to };
};
export const noteFor = (d: Pick<Detail, "notes">, scent: number) => typeof d.notes === "string" ? d.notes : d.notes[scent] ?? Object.values(d.notes)[0] ?? "";
export const notesText = (d: Pick<Detail, "notes" | "scents">) => typeof d.notes === "string" ? d.notes : (d.scents.length ? d.scents : Object.keys(d.notes).map(Number)).map((sc) => noteFor(d, sc)).join(" ");
const A = "/assets/";
const candle = A + "candle-22n.webp", cone = A + "cone-holder-22n.webp", incenseLit = A + "incense-lit.webp", terracotta = A + "terracotta.webp",
  clayWhite = A + "clay-white.webp", potter = A + "potter.webp", shelves = A + "clay-shelves.webp", flowers = A + "flowers-ritual.webp", bamboo = A + "bamboo.webp";

export const DETAILS: Detail[] = [
  { id: "p1", weightG: 650, note: "Poured by hand into stone", burnLabel: "30 hr burn", rituals: ["Evening", "Gifting"], slug: "stone-candle", name: "Stone Candle", title: "Reusable Candle", type: "Candles", tagline: "Poured by hand into stone, for the hour when the day lets go.", price: 950, size: "150 g", scents: [1, 3],
    gallery: [{ src: candle, alt: "Stone Candle, front", label: "The vessel", contain: true }, { src: clayWhite, alt: "The stone vessel on a shelf", label: "On the shelf" }, { src: flowers, alt: "Stone Candle lit beside flowers", label: "Lit" }],
    cartImg: candle, cartContain: true, editorial: flowers, editorialAlt: "Stone Candle lit beside flowers on an altar",
    specs: [["Burn time", "30 hours"], ["Weight", "150 g"], ["Wax", "Soy and beeswax"], ["Vessel", "Hand-poured stone, reusable"]],
    story: ["Each Stone Candle is cast by hand in a mineral vessel that is shaped, cured and carved with a row of hand-cut marks. We pour soy and beeswax at low heat so the scent stays soft and the flame burns clean and even.", "Once the candle is finished, the vessel is yours to keep: wash it out and use it for incense, flowers or small things on a shelf."],
    notesLabel: "Notes", notes: { 1: "Tuberose and white musk, soft and clean.", 3: "Night jasmine, green tea leaf, warm amber." },
    burn: ["How to burn", "Trim the wick to 5 mm. Let the first burn run 2 to 3 hours so the wax melts edge to edge."], care: ["Care", "Burn on a level, heat-proof surface, away from drafts, children and pets. Never leave a flame unattended. Never burn for more than 4 hours at a time."] },
  { id: "p2", weightG: 120, note: "Rolled by hand. A slow, even burn", burnLabel: "40 min burn", rituals: ["Morning"], tag: "New", slug: "morning-sandal", name: "Morning Sandal", title: "Morning Sandal", type: "Incense", tagline: "Rolled by hand. A slow, even burn to start the day.", price: 450, size: "25 sticks", scents: [0, 1],
    gallery: [{ src: incenseLit, alt: "Two incense sticks burning", label: "Lit" }, { src: bamboo, alt: "Bamboo, the base of each stick", label: "The bamboo" }],
    cartImg: incenseLit, editorial: incenseLit, editorialAlt: "Smoke rising from lit incense",
    specs: [["Burn time", "40 minutes a stick"], ["Count", "25 sticks"], ["Base", "Bamboo, hand-rolled"], ["Made", "In small batches"]],
    story: ["Each stick is rolled by hand on a thin bamboo core, dried slowly in the shade and cut to length by eye. The burn is slow and even, with very little ash.", "Sandalwood in the morning is an old habit: light one before the day begins and let the smoke settle."],
    notesLabel: "Notes", notes: { 0: "Warm sandalwood, creamy and slow.", 1: "Tuberose and white musk, soft and clean." },
    burn: ["How to burn", "Hold the tip to a flame until it glows, then blow it out. Rest the stick in a holder on a non-flammable surface."], care: ["Care", "Burn in a ventilated room, away from children and pets. Never leave it unattended."] },
  { id: "p3", weightG: 100, note: "Pressed by hand. Dense, resinous, slow", burnLabel: "30 min burn", rituals: ["Morning", "Evening"], slug: "temple-dhoop", name: "Temple Dhoop", title: "Temple Dhoop", type: "Dhoop", tagline: "Dense, resinous and slow, for the evening.", price: 540, size: "20 sticks", scents: [0, 2, 3],
    gallery: [{ src: terracotta, alt: "Terracotta pots in warm light", label: "The clay" }, { src: potter, alt: "The potter at work", label: "The hands" }],
    cartImg: terracotta, editorial: potter, editorialAlt: "A potter shaping clay",
    specs: [["Burn time", "30 minutes a stick"], ["Count", "20 sticks"], ["Base", "Natural resins and herbs"], ["Made", "In small batches"]],
    story: ["Dhoop is made with a thicker paste than incense, pressed by hand with powdered resins and woods. It burns dense and resinous, and the scent lingers in a room.", "Light one at dusk and keep a small dish nearby for the ash."],
    notesLabel: "Notes", notes: { 0: "Sandalwood and resin, warm and dry.", 2: "Oud, deep and dark.", 3: "Night flowers, clean and cool." },
    burn: ["How to burn", "Light the tip, let it flame for a few seconds, then blow it out and let it smoulder in a holder."], care: ["Care", "Burn in a ventilated room, away from children and pets. Never leave it unattended."] },
  { id: "p4", weightG: 110, note: "Pressed by hand. Twenty-five minutes each", burnLabel: "25 min per cone", rituals: ["Evening"], slug: "cone-dhoop", name: "Cone Dhoop", title: "Cone Dhoop", type: "Dhoop cones", tagline: "Pressed by hand. Twenty-five minutes each.", price: 490, size: "20 cones", scents: [0, 2],
    gallery: [{ src: cone, alt: "Dhoop cone on a holder", label: "The cone", contain: true }, { src: terracotta, alt: "Terracotta in warm light", label: "The clay" }],
    cartImg: cone, cartContain: true, editorial: terracotta, editorialAlt: "Terracotta pots in warm light",
    specs: [["Burn time", "25 minutes a cone"], ["Count", "20 cones"], ["Base", "Natural resins and herbs"], ["Holder", "Sold separately"]],
    story: ["Each cone is pressed by hand into a mould and left to dry until firm. It stands on a holder and burns down in a slow, even column of smoke.", "A cone is the simplest way to scent a small room for the length of a conversation."],
    notesLabel: "Notes", notes: { 0: "Warm sandalwood, creamy and slow.", 2: "Oud, deep and resinous." },
    burn: ["How to burn", "Set a cone on a heat-safe holder, light the tip and blow out the flame once it glows."], care: ["Care", "Burn in a ventilated room, away from children and pets. Never leave it unattended."] },
  { id: "p5", weightG: 900, note: "Thrown by hand. Sandstone glaze", burnLabel: "Single piece", rituals: ["Gifting"], colour: "Sand", slug: "clay-vessel", name: "Clay Vessel", title: "Clay Vessel", type: "Home decor", tagline: "Thrown by hand. Sandstone glaze.", price: 1200, size: "350 g", scents: [],
    gallery: [{ src: clayWhite, alt: "The clay vessel", label: "The vessel" }, { src: shelves, alt: "Clay pieces on a shelf", label: "On the shelf" }],
    cartImg: clayWhite, cartContain: true, editorial: shelves, editorialAlt: "Clay pieces on a shelf",
    specs: [["Weight", "350 g"], ["Material", "Stoneware clay"], ["Finish", "Sandstone glaze"], ["Made", "Thrown by hand, one at a time"]],
    story: ["Each vessel is thrown on a wheel, dried slowly and glazed by hand, so no two are exactly alike.", "Use it for incense ash, small flowers or keys by the door."],
    notesLabel: "Colour", notes: "Sand, with a soft, matte glaze.",
    burn: ["Use", "Works as a dish for incense ash, a small vase or a bowl for small things."], care: ["Care", "Wipe with a damp cloth. Avoid the dishwasher and sudden changes in heat."] },
  { id: "p6", weightG: 1000, note: "A lidded jar in terracotta, for the shelf", burnLabel: "Single piece", rituals: ["Gifting"], colour: "Terracotta", slug: "terracotta-jar", name: "Terracotta Jar", title: "Terracotta Jar", type: "Home decor", tagline: "A lidded jar in terracotta, for the shelf.", price: 1400, size: "420 g", scents: [],
    gallery: [{ src: shelves, alt: "Terracotta jars on a shelf", label: "On the shelf" }, { src: potter, alt: "The potter at work", label: "The hands" }],
    cartImg: shelves, editorial: potter, editorialAlt: "A potter shaping clay",
    specs: [["Weight", "420 g"], ["Material", "Terracotta"], ["Finish", "Unglazed, hand-burnished"], ["Made", "Thrown by hand, one at a time"]],
    story: ["Thrown from red terracotta and burnished by hand, each jar has a lid that sits snug on the rim.", "Keep dhoop, matches or loose tea inside."],
    notesLabel: "Colour", notes: "Warm terracotta, unglazed.",
    burn: ["Use", "Keeps dhoop and matches dry. Not for liquids."], care: ["Care", "Wipe with a dry cloth. Terracotta is porous, so keep it away from water."] },
];
export const detailFor = (slug: string) => DETAILS.find((d) => d.slug === slug);
