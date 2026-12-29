import test from "node:test";
import assert from "node:assert/strict";
import { planVideoUpload, VIDEO_MAX_BYTES } from "../src/server/video-upload";
import { ProductData } from "../src/site/product-schema";

test("video upload: only mp4 and webm, with a real size, up to the cap", () => {
  assert.equal(planVideoUpload("video/mp4", 1000).ok, true);
  assert.equal(planVideoUpload("video/webm", VIDEO_MAX_BYTES).ok, true);
  for (const t of ["image/png", "video/quicktime", "text/html", "", undefined, 5]) assert.deepEqual(planVideoUpload(t, 1000), { ok: false, error: "bad_type" });
  for (const s of [0, -1, NaN, Infinity, "10", undefined]) assert.deepEqual(planVideoUpload("video/mp4", s), { ok: false, error: "bad_size" });
  assert.deepEqual(planVideoUpload("video/mp4", VIDEO_MAX_BYTES + 1), { ok: false, error: "too_large" });
});

test("video upload: the storage path is made by the server and cannot be steered", () => {
  const r = planVideoUpload("video/mp4", 10, "../../evil/x");
  assert.ok(r.ok && /^videos\/[a-z0-9-]+\.mp4$/.test(r.path), JSON.stringify(r));
});

const base = { name: "A", title: "A", type: "Candle", tagline: "t", note: "n", burnLabel: "b", price: 100, size: "1", scents: [], cartImg: "/assets/a.webp", editorial: "/assets/a.webp", editorialAlt: "x", specs: [["a", "b"]], story: ["s", ""], notesLabel: "N", notes: "n", burn: ["a", "b"], care: ["a", "b"], rituals: [] };
const ok = "https://abc.supabase.co/storage/v1/object/public/product-images/videos/k1-x.mp4";
const g = (video?: string) => ({ ...base, gallery: [{ src: "/assets/a.webp", alt: "a", label: "A", video }] });

test("product schema: a gallery video must be an mp4/webm from our own videos folder", () => {
  assert.equal(ProductData.safeParse(g(ok)).success, true);
  assert.equal(ProductData.safeParse(g()).success, true);
  for (const v of ["https://evil.com/a.mp4", ok.replace("videos/", ""), ok.replace(".mp4", ".html"), "javascript:alert(1)"]) assert.equal(ProductData.safeParse(g(v)).success, false, v);
});
