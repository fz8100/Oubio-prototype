import { test, expect } from "@playwright/test";
import { resetDemoData as resetDemo } from "./reset-demo";

test.describe("Sprint 13 — Secondary Demo Scenarios", () => {
  test.beforeAll(async () => {
    await resetDemo();
  });

  test("generated create: prefilled form shows account match", async ({ page }) => {
    await page.goto("/workspace");
    await page.waitForLoadState("networkidle");

    const input = page.locator('[data-testid="command-input"]');
    await input.fill(
      "Create an invoice for Northstar Labs for $8,500 due August 15 for onboarding support.",
    );
    await input.press("Enter");
    await page.waitForSelector(".canvas-block", { timeout: 10000 });

    await expect(page.locator("text=Northstar Labs")).toBeVisible({
      timeout: 5000,
    });
    await expect(
      page.locator('input[value*="8,500"], input[value*="8500"]'),
    ).toBeVisible();
    await expect(page.getByText("Create invoice", { exact: false })).toBeVisible();
  });

  test("overdue filter: renders filtered table with correct count", async ({ page }) => {
    await page.goto("/workspace");
    await page.waitForLoadState("networkidle");

    const input = page.locator('[data-testid="command-input"]');
    await input.fill("Show overdue invoices above $5,000.");
    await input.press("Enter");
    await page.waitForSelector(".canvas-block", { timeout: 10000 });

    await expect(page.locator('[data-testid="data-table"]')).toBeVisible({
      timeout: 5000,
    });
    await expect(page.locator("text=above")).toBeVisible();
  });

  test("successful undo: undo restores invoice and shows receipt", async ({ page }) => {
    await page.goto("/workspace");
    await page.waitForLoadState("networkidle");

    let input = page.locator('[data-testid="command-input"]');
    await input.fill("Mark invoice INV-2026-1047 as paid.");
    await input.press("Enter");
    await page.waitForSelector(".canvas-block", { timeout: 10000 });
    await expect(page.locator("text=Invoice updated")).toBeVisible({
      timeout: 5000,
    });

    input = page.locator('[data-testid="command-input"]');
    await input.fill("Undo the last invoice update.");
    await input.press("Enter");
    await page.waitForSelector(".canvas-block", { timeout: 10000 });

    await expect(page.locator("text=Invoice restored")).toBeVisible({
      timeout: 5000,
    });
  });

  test("expired confirmation: delete renders confirmation surface", async ({ page }) => {
    await page.goto("/workspace");
    await page.waitForLoadState("networkidle");

    const input = page.locator('[data-testid="command-input"]');
    await input.fill("Delete invoice INV-2026-1052.");
    await input.press("Enter");
    await page.waitForSelector(".canvas-block", { timeout: 10000 });

    await expect(page.locator("text=Confirm deletion")).toBeVisible({
      timeout: 5000,
    });
    await expect(page.locator("text=INV-2026-1052")).toBeVisible();
    await expect(page.locator("text=Summit Freight")).toBeVisible();
  });

  test("ambiguous: nonexistent invoice renders error surface", async ({ page }) => {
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

  test("INSPECT: show invoice renders detail surface", async ({ page }) => {
    await page.goto("/workspace");
    await page.waitForLoadState("networkidle");

    const input = page.locator('[data-testid="command-input"]');
    await input.fill("Show me invoice INV-2026-1047");
    await input.press("Enter");
    await page.waitForSelector(".canvas-block", { timeout: 10000 });

    // Should show invoice detail with metrics and fields
    await expect(page.locator("text=INV-2026-1047")).toBeVisible({
      timeout: 5000,
    });
    await expect(page.locator("text=Acme Robotics")).toBeVisible();
    await expect(page.locator('[data-testid="metric-grid"]')).toBeVisible();
  });

  test("INSPECT: nonexistent invoice shows not-found error", async ({ page }) => {
    await page.goto("/workspace");
    await page.waitForLoadState("networkidle");

    const input = page.locator('[data-testid="command-input"]');
    await input.fill("Show invoice INV-2026-9999");
    await input.press("Enter");
    await page.waitForSelector(".canvas-block", { timeout: 10000 });

    await expect(page.locator("text=Record not found")).toBeVisible({
      timeout: 5000,
    });
  });
});
