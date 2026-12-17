// A dotted outline of India, built once from a hand-simplified border (lon, lat). No map library, no tiles.
const OUTLINE: [number, number][] = [
  [73.8, 36.9], [75.9, 37.0], [77.8, 35.5], [79.0, 35.4], [80.3, 35.2], [79.5, 33.0], [79.0, 31.9], [80.2, 30.5],
  [80.5, 29.7], [80.1, 28.8], [81.4, 28.2], [82.5, 27.5], [83.4, 27.4], [84.7, 27.0], [86.0, 26.6], [88.1, 26.4],
  [88.1, 27.9], [88.9, 27.3], [88.9, 26.5], [89.9, 26.7], [91.6, 26.8], [92.1, 27.0], [92.1, 28.2], [93.5, 28.6],
  [95.2, 29.2], [96.5, 29.0], [97.4, 28.3], [96.2, 27.3], [95.0, 26.0], [94.6, 24.7], [94.2, 23.9], [93.4, 23.0],
  [93.1, 22.2], [92.3, 22.9], [91.9, 23.7], [91.2, 23.1], [91.4, 24.2], [92.4, 24.9], [91.6, 25.2], [90.1, 25.2],
  [89.8, 25.3], [89.0, 25.3], [88.2, 24.9], [88.1, 24.4], [88.9, 23.2], [88.7, 22.2], [88.1, 21.6], [87.0, 21.5],
  [86.5, 20.5], [85.0, 19.6], [84.2, 18.4], [83.0, 17.4], [82.3, 16.6], [81.2, 16.0], [80.3, 15.5], [80.2, 13.5],
  [80.3, 12.5], [79.8, 11.5], [79.8, 10.3], [79.2, 10.3], [78.9, 9.3], [78.2, 8.9], [77.6, 8.1], [76.5, 9.0],
  [76.2, 10.1], [75.7, 11.4], [74.9, 12.7], [74.6, 13.9], [74.1, 15.0], [73.7, 16.2], [73.3, 17.5], [72.8, 19.0],
  [72.8, 20.0], [72.9, 21.7], [72.6, 22.2], [72.2, 21.2], [71.0, 20.8], [70.0, 21.0], [69.0, 22.3], [68.2, 23.7],
  [68.7, 24.3], [70.0, 24.8], [70.6, 25.8], [70.0, 26.5], [70.2, 27.9], [71.5, 27.9], [72.8, 29.2], [73.9, 29.9],
  [74.6, 31.0], [74.7, 32.5], [73.7, 34.4],
];

const LON0 = 67.5, LON1 = 98, LAT0 = 7.5, LAT1 = 37.5, STEP = 0.5, K = Math.cos((22 * Math.PI) / 180), S = 20;
export const MAP_W = Math.round((LON1 - LON0) * K * S), MAP_H = Math.round((LAT1 - LAT0) * S);
/** lon/lat to SVG units */
export const project = (lon: number, lat: number): [number, number] => [(lon - LON0) * K * S, (LAT1 - lat) * S];

const inside = (x: number, y: number) => {
  let c = false;
  for (let i = 0, j = OUTLINE.length - 1; i < OUTLINE.length; j = i++) {
    const [xi, yi] = OUTLINE[i], [xj, yj] = OUTLINE[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
};

/** Every dot of the map, in SVG units. */
export const DOTS: [number, number][] = (() => {
  const out: [number, number][] = [];
  for (let lat = LAT1; lat >= LAT0; lat -= STEP)
    for (let lon = LON0; lon <= LON1; lon += STEP)
      if (inside(lon, lat)) out.push(project(lon, lat));
  return out;
})();
/** Where parcels leave from: a point on the 22° N line, middle of the country. Not a named place. */
export const ORIGIN = project(78.5, 22);
export const LINE_22 = project(LON0, 22)[1];

// Where a pincode lands. Big cities by the first three digits, otherwise the middle of the state.
const CITY: Record<string, [number, number]> = {
  "110": [77.2, 28.6], "400": [72.9, 19.1], "401": [72.9, 19.3], "560": [77.6, 12.97], "600": [80.27, 13.08],
  "700": [88.36, 22.57], "500": [78.47, 17.4], "411": [73.86, 18.52], "380": [72.57, 23.03], "302": [75.8, 26.9],
};
const STATE: Record<string, [number, number]> = {
  "andhra pradesh": [79.7, 15.9], "arunachal pradesh": [94.7, 28.2], assam: [92.9, 26.2], bihar: [85.3, 25.6],
  chandigarh: [76.8, 30.7], chhattisgarh: [82.0, 21.3], "dadra and nagar haveli": [73.0, 20.2], delhi: [77.2, 28.6],
  goa: [74.1, 15.4], gujarat: [71.6, 22.7], haryana: [76.1, 29.1], "himachal pradesh": [77.2, 31.9],
  "jammu and kashmir": [75.0, 33.8], jharkhand: [85.4, 23.6], karnataka: [76.2, 14.8], kerala: [76.5, 10.3],
  ladakh: [77.6, 34.2], "madhya pradesh": [78.3, 23.5], maharashtra: [76.0, 19.4], manipur: [93.9, 24.7],
  meghalaya: [91.4, 25.5], mizoram: [92.8, 23.3], nagaland: [94.4, 26.0], odisha: [84.5, 20.6], puducherry: [79.8, 11.9],
  punjab: [75.4, 31.0], rajasthan: [74.2, 26.6], sikkim: [88.5, 27.5], "tamil nadu": [78.4, 11.1], telangana: [79.0, 17.9],
  tripura: [91.7, 23.8], "uttar pradesh": [80.9, 26.8], uttarakhand: [79.1, 30.1], "west bengal": [87.9, 23.4],
};
const REGION: Record<string, [number, number]> = {
  "1": [76.5, 29.5], "2": [80.5, 27.0], "3": [73.0, 24.5], "4": [76.0, 20.0], "5": [78.5, 16.0],
  "6": [77.0, 10.5], "7": [88.0, 23.0], "8": [85.5, 24.5], "9": [77.0, 28.0],
};
export function placeOf(pin: string, state?: string): [number, number] | null {
  const c = CITY[pin.slice(0, 3)];
  if (c) return c;
  const s = state && STATE[state.trim().toLowerCase().replace(/&/g, "and")];
  return s || REGION[pin[0]] || null;
}
