import { test, expect } from "@playwright/test";
import { resetDemoData as resetDemo } from "./reset-demo";

test.describe("Sprint 13 - Error Surfaces", () => {
  test.beforeAll(async () => {
    await resetDemo();
  });

  test("unsupported request renders unsupported surface", async ({ page }) => {
    await page.goto("/workspace");
    await page.waitForLoadState("networkidle");

    const input = page.locator('[data-testid="command-input"]');
    await input.fill("Send an email to all customers.");
    await input.press("Enter");
    await page.waitForSelector(".canvas-block", { timeout: 10000 });

    await expect(page.locator("text=Request not supported")).toBeVisible({
      timeout: 5000,
    });
    await expect(page.locator("text=How many invoices are pending?")).toBeVisible();
  });

  test("nonexistent invoice returns error surface", async ({ page }) => {
    await page.goto("/workspace");
    await page.waitForLoadState("networkidle");

    const input = page.locator('[data-testid="command-input"]');
    await input.fill("Mark invoice INV-2026-9999 as paid.");
    await input.press("Enter");
    await page.waitForSelector(".canvas-block", { timeout: 10000 });

    await expect(page.locator("text=Record not found")).toBeVisible({
      timeout: 5000,
    });
  });

  test("empty request renders empty state", async ({ page }) => {
    await page.goto("/workspace");
    await page.waitForLoadState("networkidle");

    const input = page.locator('[data-testid="command-input"]');
    await input.fill("");
    await input.press("Enter");

    await expect(page.locator('[data-testid="empty-state"]')).toBeVisible({
      timeout: 5000,
    });
  });
});
