import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

// A hook that comes after an early `return` runs on some renders and not others (for example once a customer signs in),
// and React then throws "Rendered more hooks than during the previous render". There is no linter here, so guard it with a test.
const files = (d: string): string[] => readdirSync(d).flatMap((n) => { const p = join(d, n); return statSync(p).isDirectory() ? files(p) : p.endsWith(".tsx") ? [p] : []; });
const START = /^(export )?(default )?(async )?function |^const \w+ = \(.*\) =>|^export default/;
const EARLY = /^  if \(.*\) return\b/;
const HOOK = /^  (?:const .*=\s*)?(?:React\.)?use[A-Z]\w*\(/;

test("no component calls a hook after an early return", () => {
  const bad: string[] = [];
  for (const f of files("src")) {
    let early = 0;
    readFileSync(f, "utf8").split("\n").forEach((l, i) => {
      if (START.test(l)) early = 0;
      else if (EARLY.test(l)) early ||= i + 1;
      else if (early && HOOK.test(l)) bad.push(`${f}:${i + 1} (early return at line ${early})`);
    });
  }
  assert.deepEqual(bad, []);
});
