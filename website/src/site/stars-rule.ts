// North Embers: the one place the rule lives (the database function gets the same numbers). 1 ember = 1 rupee.
export const STAR_PERCENT = 10;  // of what was paid for goods (shipping and fees excluded), earned when the order is delivered
export const STAR_DAYS = 30;    // embers expire this many days after they are earned
export const starsEarnedPaise = (subtotalPaise: number, discountPaise = 0) => Math.floor(Math.max(subtotalPaise - discountPaise, 0) * STAR_PERCENT / 100 / 100) * 100;
