// Product slugs. Ids match the PRODUCTS list in CollectionsPage until the catalogue moves to the database.
export const SLUGS: Record<string, string> = {
  p1: "stone-candle", p2: "morning-sandal", p3: "temple-dhoop", p4: "cone-dhoop", p5: "clay-vessel", p6: "terracotta-jar",
};
export const slugFor = (id: string) => SLUGS[id] ?? "stone-candle";
export const allSlugs = () => Object.values(SLUGS);
