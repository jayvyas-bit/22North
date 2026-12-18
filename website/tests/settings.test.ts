import { test } from "node:test";
import assert from "node:assert/strict";
import { DEFAULT_FRAGRANCES, DEFAULT_SETTINGS, ShopSettingsSchema } from "../src/site/shop-settings";

const { fragrances: _f, ...legacy } = DEFAULT_SETTINGS; // a row saved before fragrances existed

test("settings saved before fragrances existed still load", () => {
  assert.equal(ShopSettingsSchema.safeParse(legacy).success, true);
});
test("the shipping form, which sends no fragrances, still validates", () => {
  const p = ShopSettingsSchema.safeParse(legacy);
  assert.ok(p.success && p.data.fragrances === undefined);
});
test("fragrances: five slots, unique names, real colours", () => {
  const ok = (fr: unknown) => ShopSettingsSchema.safeParse({ ...legacy, fragrances: fr }).success;
  assert.equal(ok(DEFAULT_FRAGRANCES), true);
  assert.equal(ok(DEFAULT_FRAGRANCES.slice(0, 4)), false);
  assert.equal(ok(DEFAULT_FRAGRANCES.map((f, i) => (i === 1 ? { ...f, name: "oud" } : f))), false);
  assert.equal(ok(DEFAULT_FRAGRANCES.map((f, i) => (i === 0 ? { ...f, color: "red" } : f))), false);
  assert.equal(ok(DEFAULT_FRAGRANCES.map((f, i) => (i === 0 ? { ...f, name: "  " } : f))), false);
});
