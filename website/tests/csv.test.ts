import test from "node:test";
import assert from "node:assert/strict";
import { csvCell } from "../src/app/admin/csv";

test("spreadsheet formulas are neutralised in exports", () => {
  assert.equal(csvCell("=HYPERLINK(\"x\")"), `"'=HYPERLINK(""x"")"`);
  assert.equal(csvCell("+91 98765"), `"'+91 98765"`);
  assert.equal(csvCell("@sum"), `"'@sum"`);
  assert.equal(csvCell("Asha"), `"Asha"`);
  assert.equal(csvCell(null), `""`);
});
