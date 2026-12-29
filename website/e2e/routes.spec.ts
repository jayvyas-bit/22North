import { test, expect } from "@playwright/test";

// Every public page, in both themes: loads, has no console errors, does not scroll sideways, has no broken images.
const ROUTES = ["/", "/about", "/collections", "/products/stone-candle", "/products/morning-sandal", "/contact", "/search", "/track", "/returns/request", "/checkout", "/account", "/review", "/care-and-safety", "/shipping-and-returns", "/returns", "/refunds", "/privacy-policy", "/terms", "/cookies", "/grievance"];

for (const [theme, lights] of [["lights off", "0"], ["lights on", "1"]] as const) {
  test.describe(theme, () => {
    test.beforeEach(async ({ context }) => {
      await context.addInitScript((v) => { try { localStorage.setItem("22n-lights", v); } catch {} }, lights);
    });
    for (const route of ROUTES) {
      test(`${route} loads cleanly`, async ({ page }) => {
        const errors: string[] = [];
        page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
        page.on("pageerror", (e) => errors.push(String(e)));
        const res = await page.goto(route, { waitUntil: "load" });
        expect(res?.status(), "HTTP status").toBeLessThan(400);
        await page.waitForTimeout(1500);
        await page.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 600) { scrollTo(0, y); await new Promise((r) => setTimeout(r, 80)); } scrollTo(0, 0); });
        await page.waitForTimeout(500);
        expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), "horizontal overflow (px)").toBeLessThanOrEqual(1);
        const broken = await page.evaluate(() => [...document.images].filter((i) => i.complete && i.naturalWidth === 0 && i.getBoundingClientRect().width > 0).map((i) => i.src));
        expect(broken, "broken images").toEqual([]);
        // /review opened without its emailed link asks the server about an empty token and gets a 403; the page shows its "link not valid" state.
        const real = route === "/review" ? errors.filter((e) => !/status of 403/.test(e)) : errors;
        expect(real, "console errors").toEqual([]);
      });
    }
  });
}

test("unknown page is a real 404", async ({ page }) => {
  const res = await page.goto("/nothing-here");
  expect(res?.status()).toBe(404);
});
