// Design-system guard: new raw colours, off-scale radii and one-off button recipes must not creep back in.
// Counts are a ratchet. They may go down, never up. Lower BASELINE when you clean something up.
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

const BASELINE = { hex: 64, radius: 28, easing: 46, buttonResets: 8 };
const walk = (d) => readdirSync(d).flatMap((n) => { const p = join(d, n); return statSync(p).isDirectory() ? walk(p) : [p]; });
const css = walk("src").filter((f) => f.endsWith(".css") && !f.endsWith("tokens.css"));
const text = css.map((f) => readFileSync(f, "utf8")).join("\n");
const now = {
  hex: (text.match(/#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3}\b(?![\w-])/g) || []).length,
  radius: (text.match(/border-radius:\s*[1-9]\d*px/g) || []).length,
  easing: (text.match(/cubic-bezier\(/g) || []).length,
  // a hand-rolled button recipe: `all: unset` on a class instead of using <Button>
  buttonResets: (text.match(/\{\s*all:\s*unset;[^}]*(?:min-)?height:\s*\d+px[^}]*background:/g) || []).length,
};
let bad = false;
for (const k of Object.keys(BASELINE)) {
  const flag = now[k] > BASELINE[k];
  if (flag) bad = true;
  console.log(`${flag ? "FAIL" : "ok  "} ${k}: ${now[k]} (limit ${BASELINE[k]})`);
}
if (bad) { console.error("\nUse a token from src/ui/tokens.css or the <Button>/<TextField> components instead of a new raw value."); process.exit(1); }
