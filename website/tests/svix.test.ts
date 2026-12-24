import test from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { verifySvix } from "../src/server/svix";

const secret = "whsec_" + Buffer.from("topsecretkey").toString("base64");
const sign = (id: string, ts: string, body: string) => "v1," + createHmac("sha256", Buffer.from("topsecretkey")).update(`${id}.${ts}.${body}`).digest("base64");
const now = Date.now(), ts = String(Math.floor(now / 1000));

test("accepts a correctly signed, fresh event", () => assert.equal(verifySvix("{}", { id: "m1", ts, sig: sign("m1", ts, "{}") }, secret, now), true));
test("accepts when one of several signatures matches", () => assert.equal(verifySvix("{}", { id: "m1", ts, sig: "v1,AAAA " + sign("m1", ts, "{}") }, secret, now), true));
test("rejects a tampered body", () => assert.equal(verifySvix("{\"a\":1}", { id: "m1", ts, sig: sign("m1", ts, "{}") }, secret, now), false));
test("rejects an old event", () => { const old = String(Math.floor(now / 1000) - 3600); assert.equal(verifySvix("{}", { id: "m1", ts: old, sig: sign("m1", old, "{}") }, secret, now), false); });
test("rejects when the secret is not set or headers are missing", () => {
  assert.equal(verifySvix("{}", { id: "m1", ts, sig: sign("m1", ts, "{}") }, "", now), false);
  assert.equal(verifySvix("{}", { id: null, ts, sig: null }, secret, now), false);
});
