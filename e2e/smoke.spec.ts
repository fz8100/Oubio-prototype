import { expect, test } from "@playwright/test";
import { resetDemoData } from "./reset-demo";

test.beforeEach(resetDemoData);

test("renders the localized foundation smoke page", async ({ page }) => {
  await page.goto("/");

  await expect(page).toHaveTitle(/Oubio/);
  await expect(page.getByRole("heading", { name: "Oubio" })).toBeVisible();
  const cta = page.getByRole("button", { name: /^Start Demo$/ });
  await expect(cta).toBeEnabled();
  await expect(page.getByRole("button", { name: /Overview/ })).toHaveCount(0);
  await expect(page.getByRole("button", { name: /Oubio Workspace/ })).toHaveCount(0);
});
