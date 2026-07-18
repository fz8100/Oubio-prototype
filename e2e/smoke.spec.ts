import { expect, test } from "@playwright/test";

test("renders the localized foundation smoke page", async ({ page }) => {
  await page.goto("/");

  await expect(page).toHaveTitle(/Oubio/);
  await expect(page.getByRole("heading", { name: "Oubio" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Overview" })).toBeDisabled();
  await expect(page.getByRole("button", { name: "Oubio Workspace" })).toBeEnabled();
});
