import test from "node:test";
import assert from "node:assert/strict";
import { GET } from "../src/app/api/pincode/route";

test("pincode lookup: refuses anything that is not six digits, never calls out for it", async () => {
  const real = globalThis.fetch; let calls = 0;
  globalThis.fetch = (async () => { calls++; return new Response("[]"); }) as typeof fetch;
  try {
    for (const bad of ["", "12345", "0123456", "abcdef", "012345", "1234567"]) assert.equal((await GET(new Request(`http://x/api/pincode?pin=${bad}`))).status, 422, bad);
    assert.equal(calls, 0);
  } finally { globalThis.fetch = real; }
});

test("pincode lookup: returns only district and state, caches, and reports an outage as 502", async () => {
  const real = globalThis.fetch; let calls = 0; let mode: "ok" | "none" | "down" = "ok";
  globalThis.fetch = (async () => {
    calls++;
    if (mode === "down") return new Response("no", { status: 500 });
    return Response.json([{ Status: "Success", PostOffice: mode === "ok" ? [{ Name: "Secret", District: "Mumbai", State: "Maharashtra", Pincode: "400001" }] : null }]);
  }) as typeof fetch;
  try {
    const a = await (await GET(new Request("http://x/api/pincode?pin=400001"))).json();
    assert.deepEqual(a, [{ PostOffice: [{ District: "Mumbai", State: "Maharashtra" }] }]);
    await GET(new Request("http://x/api/pincode?pin=400001"));
    assert.equal(calls, 1); // the second answer came from the cache
    mode = "none";
    assert.deepEqual(await (await GET(new Request("http://x/api/pincode?pin=999999"))).json(), [{ PostOffice: null }]);
    mode = "down";
    assert.equal((await GET(new Request("http://x/api/pincode?pin=110001"))).status, 502);
  } finally { globalThis.fetch = real; }
});
