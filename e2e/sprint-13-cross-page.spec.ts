import { test, expect } from "@playwright/test";
import { resetDemoData as resetDemo } from "./reset-demo";

test.describe("Sprint 13 - Cross-page State", () => {
  test.beforeAll(async () => {
    await resetDemo();
  });

  test("pending confirmation persists across navigation", async ({ page }) => {
    await page.goto("/workspace");
    await page.waitForLoadState("networkidle");

    const input = page.locator('[data-testid="command-input"]');
    await input.fill("Delete invoice INV-2026-1052.");
    await input.press("Enter");
    await page.waitForSelector(".canvas-block", { timeout: 10000 });
    await expect(page.locator("text=Confirm deletion")).toBeVisible({
      timeout: 5000,
    });

    await page.goto("/crm");
    await page.waitForLoadState("networkidle");
    await expect(page.locator("text=Dashboard")).toBeVisible({ timeout: 5000 });

    await page.goto("/workspace");
    await page.waitForLoadState("networkidle");
    await page.waitForSelector(".canvas-block", { timeout: 10000 });
    await expect(page.locator("text=Confirm deletion")).toBeVisible({
      timeout: 5000,
    });
  });

  test("stale reference clears after reset", async ({ page }) => {
    await page.goto("/workspace");
    await page.waitForLoadState("networkidle");

    const input = page.locator('[data-testid="command-input"]');
    await input.fill("Mark invoice INV-2026-1047 as paid.");
    await input.press("Enter");
    await page.waitForSelector(".canvas-block", { timeout: 10000 });

    await page.goto("/crm");
    await page.waitForLoadState("networkidle");

    await resetDemo();

    await page.goto("/workspace");
    await page.waitForLoadState("networkidle");
    await page.waitForSelector('[data-testid="empty-state"]', {
      timeout: 10000,
    });
  });
});
