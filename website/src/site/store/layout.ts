// Blockout layout for the 3D store. Metres. A larger boutique: 14 x 10 m (140 m2), 3.6 m ceiling.
// Replace each `shape` and each fixture with a real model when it arrives.
export type Shape = "tin" | "box" | "bundle" | "cones" | "tray" | "cup";
// id is unique. scent is the fragrance index for that variant. soon marks a placeholder with no catalogue product yet.
export type Spot = { id: string; slug: string; shape: Shape; pos: [number, number, number]; zone: string; scent?: number; soon?: { name: string; type: string } };
export type Fixture = { size: [number, number, number]; pos: [number, number, number]; mat: "oak" | "dark" | "rug" | "art" | "brass" };
export const ROOM = { w: 14, d: 10, h: 3.6 };
export const WALK_START: [number, number, number] = [0, 1.6, 4.2];
// The four categories are the only zones.
export const ZONES: { id: string; label: string; cam: [number, number, number]; look: [number, number, number] }[] = [
  { id: "all", label: "Whole room", cam: [0, 8.6, 10.4], look: [0, 0.3, -0.6] },
  { id: "candles", label: "Candles", cam: [-4.6, 1.8, -2.0], look: [-4.6, 1.1, -4.4] },
  { id: "incense", label: "Home fragrance sticks", cam: [4.6, 1.8, -2.0], look: [4.6, 1.1, -4.4] },
  { id: "cones", label: "Cones", cam: [0, 2.0, 1.9], look: [0, 0.8, -0.5] },
  { id: "decor", label: "Home decor", cam: [-3.2, 1.8, 2.6], look: [-5.5, 0.7, 2.6] },
];
// Accent lights: one spot per display, aimed at [x, z].
export const LIGHTS: [number, number][] = [[-4.6, -4.3], [4.6, -4.3], [0, -0.5], [-5.5, 2.6], [5.6, 2.6], [0, -4.4], [-2.2, 3.2], [2.2, 3.2]];
// Free-standing shelf unit: four boards between two end panels.
const shelf = (x: number): Fixture[] => [
  ...[0.5, 1.0, 1.5, 2.0].map((y): Fixture => ({ size: [2.8, 0.05, 0.4], pos: [x, y, -4.4], mat: "oak" })),
  ...[-1.4, 1.4].map((dx): Fixture => ({ size: [0.05, 2.05, 0.4], pos: [x + dx, 1.0, -4.4], mat: "oak" })),
];
export const FIXTURES: Fixture[] = [
  ...shelf(-4.6), ...shelf(4.6),
  { size: [1.8, 2.4, 0.05], pos: [0, 1.2, -4.6], mat: "art" },                    // free-standing art panel, back centre
  { size: [5.0, 0.02, 3.4], pos: [0, 0.01, -0.5], mat: "rug" },                   // rug under the island
  { size: [3.4, 0.06, 1.1], pos: [0, 0.8, -0.5], mat: "oak" },                    // centre table top
  ...([[-1.5, -0.9], [1.5, -0.9], [-1.5, -0.1], [1.5, -0.1]] as const).map(([x, z]): Fixture => ({ size: [0.06, 0.8, 0.06], pos: [x, 0.4, z], mat: "oak" })),
  ...[0.8, 2.0, 3.2, 4.4].map((z): Fixture => ({ size: [0.5, 0.7, 0.5], pos: [-5.5, 0.35, z], mat: "oak" })), // decor plinths
  { size: [0.6, 1.0, 2.2], pos: [5.6, 0.5, 2.6], mat: "dark" },                   // counter
  { size: [0.62, 0.04, 2.24], pos: [5.6, 1.02, 2.6], mat: "brass" },
  { size: [1.4, 0.4, 0.6], pos: [-2.2, 0.2, 3.4], mat: "dark" },                  // low benches
  { size: [1.4, 0.4, 0.6], pos: [2.2, 0.2, 3.4], mat: "dark" },
];
// 2 candle fragrances, 4 sticks, 4 cones, 4 small decor pieces.
export const SPOTS: Spot[] = [
  { id: "candle-1", slug: "stone-candle", shape: "tin", pos: [-5.2, 1.025, -4.4], zone: "candles", scent: 1 },
  { id: "candle-2", slug: "stone-candle", shape: "tin", pos: [-4.0, 1.025, -4.4], zone: "candles", scent: 3 },
  { id: "sticks-1", slug: "morning-sandal", shape: "box", pos: [4.0, 1.025, -4.4], zone: "incense", scent: 0 },
  { id: "sticks-2", slug: "morning-sandal", shape: "box", pos: [5.2, 1.025, -4.4], zone: "incense", scent: 1 },
  { id: "sticks-3", slug: "temple-dhoop", shape: "bundle", pos: [4.0, 1.525, -4.4], zone: "incense", scent: 0 },
  { id: "sticks-4", slug: "temple-dhoop", shape: "bundle", pos: [5.2, 1.525, -4.4], zone: "incense", scent: 2 },
  { id: "cones-1", slug: "cone-dhoop", shape: "cones", pos: [-1.2, 0.83, -0.5], zone: "cones", scent: 0 },
  { id: "cones-2", slug: "cone-dhoop", shape: "cones", pos: [-0.4, 0.83, -0.5], zone: "cones", scent: 2 },
  { id: "cones-3", slug: "", shape: "cones", pos: [0.4, 0.83, -0.5], zone: "cones", soon: { name: "New cones", type: "Dhoop cones" } },
  { id: "cones-4", slug: "", shape: "cones", pos: [1.2, 0.83, -0.5], zone: "cones", soon: { name: "New cones", type: "Dhoop cones" } },
  { id: "decor-1", slug: "clay-vessel", shape: "cup", pos: [-5.5, 0.7, 0.8], zone: "decor" },
  { id: "decor-2", slug: "", shape: "cup", pos: [-5.5, 0.7, 2.0], zone: "decor", soon: { name: "New piece", type: "Home decor" } },
  { id: "decor-3", slug: "terracotta-jar", shape: "tray", pos: [-5.5, 0.7, 3.2], zone: "decor" },
  { id: "decor-4", slug: "", shape: "tray", pos: [-5.5, 0.7, 4.4], zone: "decor", soon: { name: "New piece", type: "Home decor" } },
];
// Names as shown in the store. The catalogue name stays as it is (emails, orders and tax codes match on it).
export const LABELS: Record<string, string> = { "stone-candle": "Candle" };
