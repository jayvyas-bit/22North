import { test } from "node:test";
import assert from "node:assert/strict";
import { can, tabAllowed, mayRefund, leavesNoOwner, normalizeRole, PERMISSIONS, TAB_PERMISSION } from "../src/server/permissions";

test("owner can do everything, including unknown names", () => {
  for (const p of PERMISSIONS) assert.ok(can("owner", p));
  assert.ok(can("owner", "brand.new"));
});
test("manager: everything except team, settings, finance export", () => {
  assert.ok(can("manager", "orders.refund") && can("manager", "products.manage") && can("manager", "reports.view"));
  for (const p of ["team.manage", "settings.manage", "finance.export"]) assert.equal(can("manager", p), false);
});
test("packer only sees orders, ships, reads stock", () => {
  const ok = PERMISSIONS.filter((p) => can("packer", p));
  assert.deepEqual([...ok].sort(), ["inventory.view", "orders.ship", "orders.view"]);
});
test("support: orders read, returns, messages, reviews, customers read", () => {
  const ok = PERMISSIONS.filter((p) => can("support", p));
  assert.deepEqual([...ok].sort(), ["customers.view", "messages.manage", "orders.view", "returns.manage", "reviews.manage"]);
  assert.equal(can("support", "orders.ship"), false);
});
test("legacy staff is packer plus support", () => {
  for (const p of PERMISSIONS) assert.equal(can("staff", p), can("packer", p) || can("support", p));
  assert.equal(normalizeRole("staff"), "staff");
  assert.equal(normalizeRole("weird"), "staff");
});
test("unknown names and tabs are owner and manager only", () => {
  assert.equal(can("manager", "waitlist.manage"), true);
  for (const r of ["packer", "support", "staff"] as const) assert.equal(can(r, "waitlist.manage"), false);
  assert.equal(tabAllowed("manager", "codrisk"), true);
  assert.equal(tabAllowed("packer", "codrisk"), false);
  assert.equal(tabAllowed("manager", "gst"), false);
  assert.equal(tabAllowed("owner", "gst"), true);
});
test("tabs map to real permissions", () => { for (const p of Object.values(TAB_PERMISSION)) assert.ok((PERMISSIONS as readonly string[]).includes(p)); });
test("refund limit applies to managers only", () => {
  assert.equal(mayRefund("owner", 99_999_999), true);
  assert.equal(mayRefund("manager", 500_000, 500_000), true);
  assert.equal(mayRefund("manager", 500_001, 500_000), false);
  assert.equal(mayRefund("packer", 1), false);
  assert.equal(mayRefund("support", 1), false);
});
test("last owner is protected", () => {
  const ms = [{ email: "a@x.com", role: "owner", active: true }, { email: "b@x.com", role: "manager", active: true }];
  assert.equal(leavesNoOwner([], ms, "a@x.com", { remove: true }), true);
  assert.equal(leavesNoOwner([], ms, "a@x.com", { role: "manager" }), true);
  assert.equal(leavesNoOwner([], ms, "a@x.com", { active: false }), true);
  assert.equal(leavesNoOwner([], ms, "a@x.com", { role: "owner" }), false);
  assert.equal(leavesNoOwner([], ms, "b@x.com", { remove: true }), false);
  assert.equal(leavesNoOwner(["env@x.com"], ms, "a@x.com", { remove: true }), false); // an ADMIN_EMAILS owner remains
  assert.equal(leavesNoOwner([], [...ms, { email: "c@x.com", role: "owner", active: true }], "a@x.com", { remove: true }), false);
});
