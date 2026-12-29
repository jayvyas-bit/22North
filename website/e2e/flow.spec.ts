import { test, expect, type Page } from "@playwright/test";

// Cart to checkout. Stops before payment on purpose: no valid phone, no Pay click that could pass, no order is ever created.
// Phones step through Delivery > Contact > Payment; desktop shows one page. Both are handled here.
async function reachBill(page: Page) {
  await page.getByRole("button", { name: /^Add to cart/ }).first().click();
  await expect(page.locator(".nb")).toContainText(/\(\s*1\s*\)/);
  await page.goto("/checkout");
  await page.fill("#co-pincode", "400601");
  await expect(page.getByText(/Delivering to Thane/)).toBeVisible();
  await page.fill("#co-line1", "Test 1, Payment Check Building");
  const next = page.getByRole("button", { name: /Next: your details/ });
  if (await next.count()) await next.click();
  const bill = page.getByRole("button", { name: /View bill/ });
  if (await bill.count()) await bill.click();
  await expect(page.getByText("Subtotal")).toBeVisible();
}

test("add to cart, then checkout validates and prices the bag", async ({ page }) => {
  const writes: string[] = [];
  page.on("request", (r) => { if (["POST", "PUT", "PATCH", "DELETE"].includes(r.method())) writes.push(`${r.method()} ${new URL(r.url()).pathname}`); });

  await page.goto("/products/stone-candle");
  await expect(page.getByRole("button", { name: /^Add to cart/ }).first()).toBeVisible();
  await page.getByRole("button", { name: /^Add to cart/ }).first().click();
  await page.goto("/checkout");
  // Submitting an empty delivery step shows the errors and goes nowhere.
  const go = page.getByRole("button", { name: /Next: your details|^Pay/ }).first();
  await go.click();
  await expect(page.getByText("Enter a 6-digit pincode")).toBeVisible();
  await expect(page.getByText("Enter your flat, house no. or building")).toBeVisible();

  await page.fill("#co-pincode", "400601");
  await expect(page.getByText(/Delivering to Thane/)).toBeVisible();
  await page.fill("#co-line1", "Test 1, Payment Check Building");
  const next = page.getByRole("button", { name: /Next: your details/ });
  if (await next.count()) await next.click();
  const bill = page.getByRole("button", { name: /View bill/ });
  if (await bill.count()) await bill.click();
  await expect(page.getByText("Subtotal")).toBeVisible();
  const text = await page.locator("body").innerText();
  const num = (label: string) => Number(new RegExp(`${label}\\s*\\n?\\s*₹\\s*([\\d,]+)`).exec(text)?.[1].replace(/,/g, ""));
  expect(num("Subtotal") + num("Shipping"), "subtotal + shipping = total").toBe(num("Total"));
  expect(writes.filter((w) => !w.endsWith("/api/events")), "no order or payment request was made").toEqual([]);
});

test("a product page and checkout quote the same delivery charge", async ({ page }) => {
  await page.goto("/products/stone-candle");
  await page.fill("#pp-dlv-pin", "400601");
  await expect(page.locator(".pp-dlv-res")).toContainText(/Delivery ₹\d+/);
  const pdp = /Delivery ₹(\d+)/.exec(await page.locator(".pp-dlv-res").innerText())?.[1];
  await reachBill(page);
  await expect(page.locator("body")).toContainText(new RegExp(`Shipping\\s*₹${pdp}`));
});
