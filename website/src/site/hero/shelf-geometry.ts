// Geometry of 22-north-oak-shelves.glb (metres) and the front camera used to draw it.
// The same maths places the HTML products on the ledges, so they line up with the 3D shelf at any size.
export const TILT = (11 * Math.PI) / 180;
export const FRAME_W = 1.2, FRAME_H = 0.86;
const CY = 0.37 * Math.cos(TILT); // screen-space centre of the frame
export const LEDGE_TOP = 0.021, LEDGE_Z = 0.1;
// Each shelf: left end x, width, base y (the glb origin of that shelf).
export const SHELVES = [
  { x0: -0.54, w: 1.08, y: 0.54 },
  { x0: -0.38, w: 0.92, y: 0.27 },
  { x0: -0.54, w: 1.08, y: 0 },
] as const;
/** World point (x metres, y metres, z metres) to percent of the frame: left, top. */
export function toFrame(x: number, y: number, z = LEDGE_Z) {
  const sy = y * Math.cos(TILT) - z * Math.sin(TILT);
  return { left: ((x + FRAME_W / 2) / FRAME_W) * 100, top: (1 - (sy - (CY - FRAME_H / 2)) / FRAME_H) * 100 };
}
export const CAMERA_CY = CY;

// Products on the ledges: shelf index, x centre (metres), collection group, shape, and the product page a click opens.
// The tray, cup and incense bundle are stand-ins until each has its own 3D model; they open the closest matching product.
export type GroupKey = "candles" | "incense" | "cones" | "decor";
export type Kind = "tin" | "tin-open" | "box" | "box-short" | "bundle" | "cones" | "tray" | "cup";
export const PRODUCTS: { s: 0 | 1 | 2; x: number; g: GroupKey; kind: Kind; slug: string }[] = [
  { s: 0, x: -0.12, g: "candles", kind: "tin", slug: "stone-candle" },
  { s: 1, x: -0.27, g: "incense", kind: "box", slug: "morning-sandal" },
  { s: 1, x: -0.17, g: "incense", kind: "box-short", slug: "morning-sandal" },
  { s: 1, x: -0.05, g: "incense", kind: "bundle", slug: "temple-dhoop" },
  { s: 1, x: 0.1, g: "cones", kind: "cones", slug: "cone-dhoop" },
  { s: 1, x: 0.23, g: "cones", kind: "cones", slug: "cone-dhoop" },
  { s: 2, x: -0.2, g: "decor", kind: "tray", slug: "terracotta-jar" },
  { s: 2, x: 0.02, g: "decor", kind: "cup", slug: "clay-vessel" },
];
