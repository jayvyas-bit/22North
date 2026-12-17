// Search suggestions. Keep in step with product-data.ts.
export const SUGGEST: { name: string; type: string; price: number; slug: string }[] = [
  { name: "Stone Candle", type: "Candles", price: 950, slug: "stone-candle" },
  { name: "Morning Sandal", type: "Incense", price: 450, slug: "morning-sandal" },
  { name: "Temple Dhoop", type: "Dhoop", price: 540, slug: "temple-dhoop" },
  { name: "Cone Dhoop", type: "Dhoop cones", price: 490, slug: "cone-dhoop" },
  { name: "Clay Vessel", type: "Home decor", price: 1200, slug: "clay-vessel" },
  { name: "Terracotta Jar", type: "Home decor", price: 1400, slug: "terracotta-jar" },
];
export const suggest = (q: string) => { const t = q.trim().toLowerCase(); return t ? SUGGEST.filter((s) => `${s.name} ${s.type}`.toLowerCase().includes(t)).slice(0, 5) : []; };
