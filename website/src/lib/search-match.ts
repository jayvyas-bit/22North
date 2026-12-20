// Forgiving shop search: Indian everyday words map to what the shop calls things, and one slip of the keyboard still finds the product.
const SYNONYMS: Record<string, string[]> = {
  agarbatti: ["incense"], agarbathi: ["incense"], agarbati: ["incense"], agarbatthi: ["incense"], stick: ["incense"], sticks: ["incense"],
  diya: ["candle", "vessel"], diyas: ["candle", "vessel"], deepam: ["candle", "vessel"], deepak: ["candle", "vessel"], lamp: ["candle", "vessel"],
  dhup: ["dhoop"], dhoopam: ["dhoop"], sambrani: ["dhoop"], loban: ["dhoop"], cone: ["dhoop"], cones: ["dhoop"],
  chandan: ["sandal"], sandalwood: ["sandal"],
  pot: ["jar", "vessel"], holder: ["vessel", "jar"],
};

// Optimal string alignment distance: one insertion, deletion, substitution or swap of two neighbouring letters each count as 1.
export function editDistance(a: string, b: string): number {
  const m = a.length, n = b.length;
  const d: number[][] = Array.from({ length: m + 1 }, (_, i) => [i, ...Array(n).fill(0)]);
  for (let j = 1; j <= n; j++) d[0][j] = j;
  for (let i = 1; i <= m; i++) for (let j = 1; j <= n; j++) {
    d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
  }
  return d[m][n];
}

/** How well the text answers the query: 0 no match, 1 only a near-miss spelling, 2 through a synonym, 3 the typed words appear as written. Every term must match; the weakest term sets the score. */
export function strength(query: string): (text: string) => number {
  const terms = query.toLowerCase().split(/\s+/).filter(Boolean);
  return (text) => {
    const t = text.toLowerCase();
    const words = t.split(/[^a-z0-9]+/).filter(Boolean);
    let worst = 3;
    for (const term of terms) {
      let s = 0;
      if (t.includes(term)) s = 3;
      else if ((SYNONYMS[term] ?? []).some((x) => t.includes(x))) s = 2;
      else {
        // Typo tolerance: one slip for 5-letter words, two for 6 or more. Shorter words get none, so "rose" does not match "rise". The first letter must agree: people rarely slip there, and it keeps "sandle" from meaning "candle".
        const slips = term.length >= 6 ? 2 : term.length === 5 ? 1 : 0;
        if (slips > 0 && words.some((w) => w[0] === term[0] && Math.abs(w.length - term.length) <= slips && editDistance(term, w) <= slips)) s = 1;
      }
      if (!s) return 0;
      worst = Math.min(worst, s);
    }
    return terms.length ? worst : 0;
  };
}

/** True when every search term is found in the text, directly, through a synonym, or (unless fuzzy is off) as a near-miss spelling of a whole word. */
export function matcher(query: string, opts: { fuzzy?: boolean } = {}): (text: string) => boolean {
  const s = strength(query), min = opts.fuzzy === false ? 2 : 1;
  return (text) => s(text) >= min;
}
