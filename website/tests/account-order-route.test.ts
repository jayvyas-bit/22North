import test from "node:test";
import assert from "node:assert/strict";
import { POST, GET } from "../src/app/api/account/orders/[id]/route";

const ctx = (id: string) => ({ params: Promise.resolve({ id }) });
const post = (id: string, body: unknown, auth?: string) => POST(new Request(`http://x/api/account/orders/${id}`, { method: "POST", headers: { "content-type": "application/json", ...(auth ? { authorization: auth } : {}) }, body: JSON.stringify(body) }), ctx(id));

test("customer order route: a malformed order id is not found, whatever the body", async () => {
  for (const id of ["", "22N-1234", "22N-zzzzzzzz", "../../etc", "22N-12345678X"]) assert.equal((await post(id, { action: "cancel" })).status, 404, id);
});

test("customer order route: no signed-in customer means 401, never a refund", async () => {
  assert.equal((await post("22N-ABCDEF12", { action: "cancel" })).status, 401);
  assert.equal((await post("22N-ABCDEF12", { action: "cancel" }, "Bearer nope")).status, 401);
  assert.equal((await GET(new Request("http://x/api/account/orders/22N-ABCDEF12"), ctx("22N-ABCDEF12"))).status, 401);
});
