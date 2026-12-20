// Shop search: synonyms and typo tolerance. Run with `npm test`.
import test from "node:test";
import assert from "node:assert/strict";
import { matcher, editDistance, strength } from "../src/lib/search-match";

const incense = "Morning Sandal Incense Sandal, a soft musk";
const candle = "Stone Candle Candles The White Hour";
const dhoop = "Temple Dhoop Dhoop";

test("a swap of two neighbouring letters counts as one slip", () => {
  assert.equal(editDistance("candel", "candle"), 1);
  assert.equal(editDistance("sandle", "sandal"), 2);
  assert.equal(editDistance("abc", "xyz"), 3);
});
test("exact words and parts of words still match", () => {
  assert.ok(matcher("candle")(candle));
  assert.ok(matcher("san")(incense));
  assert.ok(matcher("stone white")(candle));
});
test("everyday Indian words find the right products", () => {
  assert.ok(matcher("agarbatti")(incense));
  assert.ok(!matcher("agarbatti")(candle));
  assert.ok(matcher("diya")(candle));
  assert.ok(matcher("loban")(dhoop));
  assert.ok(matcher("chandan")(incense));
});
test("typos are forgiven in longer words", () => {
  assert.ok(matcher("sandle")(incense));
  assert.ok(matcher("candel")(candle));
  assert.ok(matcher("dhoup")(dhoop));
});
test("short words and unrelated words are not guessed", () => {
  assert.ok(!matcher("rise")("Rose petal"));
  assert.ok(!matcher("laptop")(candle));
  assert.ok(!matcher("candle sofa")(candle));
});
test("direct matches outrank synonyms, which outrank near-miss spellings", () => {
  assert.equal(strength("sandal")("Morning Sandal Incense"), 3);
  assert.equal(strength("agarbatti")(incense), 2);
  assert.equal(strength("sandle")("Morning Sandal Incense"), 1);
  assert.equal(strength("laptop")(candle), 0);
});
test("a near-miss keeps the first letter, so sandle means sandal and not candle", () => {
  assert.ok(matcher("sandle")(incense));
  assert.ok(!matcher("sandle")(candle));
});
test("fuzzy matching can be switched off for long prose", () => {
  assert.ok(matcher("sandle")("sandal soap"));
  assert.ok(!matcher("sandle", { fuzzy: false })("sandal soap"));
  assert.ok(matcher("agarbatti", { fuzzy: false })(incense));
});
