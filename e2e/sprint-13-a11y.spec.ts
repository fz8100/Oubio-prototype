import { test, expect } from "@playwright/test";
import { resetDemoData as resetDemo } from "./reset-demo";

test.describe("Sprint 13 - Accessibility", () => {
  test.beforeAll(async () => {
    await resetDemo();
  });

  test("command input has accessible label", async ({ page }) => {
    await page.goto("/workspace");
    await page.waitForLoadState("networkidle");

    const input = page.locator('[data-testid="command-input"]');
    await expect(input).toHaveAttribute("aria-label");
  });

  test("canvas announces updates via live region", async ({ page }) => {
    await page.goto("/workspace");
    await page.waitForLoadState("networkidle");

    const input = page.locator('[data-testid="command-input"]');
    await input.fill("How many invoices are pending?");
    await input.press("Enter");

    const liveRegion = page.locator('[aria-live="polite"]');
    await expect(liveRegion).toBeVisible({ timeout: 5000 });
  });

  test("workspace has one main landmark", async ({ page }) => {
    await page.goto("/workspace");
    await page.waitForLoadState("networkidle");

    const mains = page.locator("main");
    await expect(mains).toHaveCount(1);
  });

  test("delete confirmation has checkbox", async ({ page }) => {
    await page.goto("/workspace");
    await page.waitForLoadState("networkidle");

    const input = page.locator('[data-testid="command-input"]');
    await input.fill("Delete invoice INV-2026-1052.");
    await input.press("Enter");
    await page.waitForSelector(".canvas-block", { timeout: 10000 });

    const checkbox = page.getByRole("checkbox");
    await expect(checkbox).toBeVisible({ timeout: 5000 });
  });
});
