import { defineConfig, devices } from "@playwright/test";

// Smoke and regression tests for the live storefront. Read-only: they never place an order,
// never enter a valid phone number and never click Pay. Point them elsewhere with E2E_BASE_URL.
//   npx playwright test -c e2e
export default defineConfig({
  testDir: ".",
  timeout: 60_000,
  retries: 1,
  fullyParallel: true,
  reporter: [["list"], ["html", { open: "never", outputFolder: "../playwright-report" }]],
  use: {
    baseURL: process.env.E2E_BASE_URL ?? "https://22north-website.vercel.app",
    reducedMotion: "reduce",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    { name: "desktop-chromium", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } } },
    { name: "mobile-chromium", use: { ...devices["Pixel 7"] } },
    { name: "mobile-safari", use: { ...devices["iPhone 14"] } },
  ],
});
