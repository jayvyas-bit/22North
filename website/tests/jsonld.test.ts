import { test } from "node:test";
import assert from "node:assert/strict";
import { faqLd, offerLd, shippingLd, breadcrumbLd, organizationLd, ldString } from "../src/lib/jsonld";
const ship = { freeShippingRupees: 599, zoneRupees: { A: 49, B: 59, C: 69, D: 79, E: 129 } };
test("one price gives a plain Offer", () => {
  const o = offerLd("https://x/p", { from: 300, to: 300, varies: false }, ship) as Record<string, unknown>;
  assert.equal(o["@type"], "Offer"); assert.equal(o.price, 300); assert.equal(o.lowPrice, undefined);
});
test("varying prices give an AggregateOffer with low and high", () => {
  const o = offerLd("https://x/p", { from: 300, to: 450, varies: true }, ship) as Record<string, unknown>;
  assert.equal(o["@type"], "AggregateOffer"); assert.equal(o.lowPrice, 300); assert.equal(o.highPrice, 450); assert.equal(o.price, undefined);
});
test("shipping is free at or above the threshold, else cheapest zone", () => {
  assert.equal(shippingLd(599, ship).shippingRate.value, 0);
  assert.equal(shippingLd(598, ship).shippingRate.value, 49);
});
test("sold out is reported", () => {
  assert.equal((offerLd("u", { from: 1, to: 1, varies: false }, ship, false) as { availability: string }).availability, "https://schema.org/OutOfStock");
});
test("breadcrumbs are numbered", () => {
  const b = breadcrumbLd([{ name: "Home", path: "/" }, { name: "A", path: "/a" }]);
  assert.equal(b.itemListElement[1].position, 2);
});
test("placeholder phone is left out and < is escaped", () => {
  const o = organizationLd({ email: "a@b.c", phone: "[Support phone number]" });
  assert.equal(JSON.stringify(o).includes("telephone"), false);
  assert.equal(ldString({ a: "</script>" }).includes("</script>"), false);
});
test("FAQ markup lists each question with its answer", () => {
  const f = faqLd([{ q: "Is it handmade?", a: "Yes." }]);
  assert.equal(f.mainEntity[0].name, "Is it handmade?"); assert.equal(f.mainEntity[0].acceptedAnswer.text, "Yes.");
});
