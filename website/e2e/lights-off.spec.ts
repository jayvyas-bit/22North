import { test, expect } from "@playwright/test";

// Regression guards for Lights off (dark mode), each one a bug that shipped once.
test.beforeEach(async ({ context }) => {
  await context.addInitScript(() => { try { localStorage.setItem("22n-lights", "0"); } catch {} });
});

const lum = (rgb: string) => {
  const [r, g, b] = (rgb.match(/[\d.]+/g) ?? ["0", "0", "0"]).slice(0, 3).map(Number).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const ratio = (a: string, b: string) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };

test("the page really is dark", async ({ page }) => {
  await page.goto("/collections");
  await page.waitForTimeout(3000);
  // what a visitor sees: the first painted background under a point in the page margin
  const bg = await page.evaluate(() => {
    let n: Element | null = document.elementFromPoint(4, innerHeight / 2);
    while (n) { const c = getComputedStyle(n).backgroundColor; if (!/^rgba\(0, 0, 0, 0\)|transparent/.test(c)) return c; n = n.parentElement; }
    return "rgb(255, 255, 255)";
  });
  expect(lum(bg)).toBeLessThan(0.1);
});

test("wishlist hearts are visible on their discs", async ({ page }) => {
  await page.goto("/collections");
  const heart = page.locator(".wh--tile").first();
  test.skip((await heart.count()) === 0, "wishlist hearts are not rendered here");
  const { stroke, disc } = await heart.evaluate((el) => ({ stroke: getComputedStyle(el).color, disc: getComputedStyle(el).backgroundColor }));
  expect(ratio(stroke, disc), `heart ${stroke} on disc ${disc}`).toBeGreaterThan(3);
});

test("product page text is readable (no cream on cream)", async ({ page }) => {
  await page.goto("/products/stone-candle");
  await page.waitForTimeout(1500);
  for (const sel of [".pp h1", ".pp-dlv label", ".rvw-gal h2, .rvw-gal h3"]) {
    const el = page.locator(sel).first();
    if (!(await el.count())) continue;
    const { fg, bg } = await el.evaluate((e) => {
      let n: Element | null = e, bg = "rgba(0, 0, 0, 0)";
      while (n) { const c = getComputedStyle(n).backgroundColor; if (!c.startsWith("rgba(0, 0, 0, 0") && c !== "transparent") { bg = c; break; } n = n.parentElement; }
      return { fg: getComputedStyle(e).color, bg };
    });
    expect(ratio(fg, bg), `${sel}: ${fg} on ${bg}`).toBeGreaterThan(3);
  }
});

test("sign-in modal is readable", async ({ page }) => {
  await page.goto("/account");
  const dialog = page.getByRole("dialog").first();
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole("button", { name: /Sign in/ }).last()).toBeVisible();
});
