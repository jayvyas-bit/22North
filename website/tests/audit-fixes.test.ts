import test from "node:test";
import assert from "node:assert/strict";
import { addressKey } from "../src/server/address-key";
import { webhookAuthOk } from "../src/server/delhivery";
import { shadowfax } from "../src/server/couriers/shadowfax";

test("address key: same place written differently is one key", () => {
  const a = addressKey("12, MG Road", "560001");
  assert.equal(a, addressKey("12 mg  road.", "560 001"));
  assert.equal(a, addressKey("No. 12, M.G. Road", "560001"));
  assert.notEqual(a, addressKey("14, MG Road", "560001"));
  assert.notEqual(a, addressKey("12, MG Road", "560002"));
});

test("webhook secret in the URL is ignored unless WEBHOOK_URL_KEY=1", () => {
  process.env.DELHIVERY_WEBHOOK_AUTH = "s3cret"; process.env.SHADOWFAX_WEBHOOK_AUTH = "s3cret";
  delete process.env.WEBHOOK_URL_KEY;
  assert.equal(webhookAuthOk(null, "s3cret"), false);
  assert.equal(shadowfax.webhookAuthOk(null, "s3cret"), false);
  assert.equal(webhookAuthOk("Token s3cret"), true);
  process.env.WEBHOOK_URL_KEY = "1";
  assert.equal(webhookAuthOk(null, "s3cret"), true);
  assert.equal(shadowfax.webhookAuthOk(null, "s3cret"), true);
  delete process.env.WEBHOOK_URL_KEY;
});

import { codFlood, COD_PER_HOUR_LIMIT } from "../src/server/cod-risk-rules";
test("cash-on-delivery flood brake: trips only at an hour's volume no small shop reaches", () => {
  assert.equal(codFlood(0), false);
  assert.equal(codFlood(COD_PER_HOUR_LIMIT - 1), false);
  assert.equal(codFlood(COD_PER_HOUR_LIMIT), true);
});
