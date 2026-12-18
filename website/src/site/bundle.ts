// Bundle saving: a small, real saving on one unit of an add-on that pairs with something already in the bag.
// Shared by the page (to show it) and the server (to charge it), so the two can never disagree.
export const BUNDLE_PCT = 10;

// One quiet suggestion, shown as a pairing and not a sale: something from a different family than what is already in the bag.
export const PAIRS: Record<string, string[]> = { Candles: ["Dhoop", "Incense", "Home decor"], Incense: ["Candles", "Home decor"], Dhoop: ["Candles", "Home decor"], "Dhoop cones": ["Candles", "Home decor"], "Home decor": ["Candles", "Incense"] };

/** Whole rupees off one unit. Prices are whole rupees, so this is exact in paise as well. */
export const bundleSaving = (priceRupees: number) => Math.floor((priceRupees * BUNDLE_PCT) / 100);

/** An add-on of `type` qualifies when another product in the bag is from a family that pairs with it. */
export const bundleEligible = (type: string, otherTypes: string[]) => otherTypes.some((t) => PAIRS[t]?.includes(type));
