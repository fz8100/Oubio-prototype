import { test, expect } from "@playwright/test";
import { resetDemoData as resetDemo } from "./reset-demo";

test.describe("Sprint 13 — Demo Mode Commands", () => {
  test.beforeAll(async () => {
    await resetDemo();
  });

  test("command 1: pending invoices query renders metrics and table", async ({
    page,
  }) => {
    await page.goto("/workspace");
    await page.waitForLoadState("networkidle");

    const input = page.locator('[data-testid="command-input"]');
    await input.fill("How many invoices are pending?");
    await input.press("Enter");
    await page.waitForSelector(".canvas-block", { timeout: 10000 });

    const metricGrid = page.locator('[data-testid="metric-grid"]');
    await expect(metricGrid).toBeVisible({ timeout: 5000 });
    const dataTable = page.locator('[data-testid="data-table"]');
    await expect(dataTable).toBeVisible();
    await expect(page.locator("text=Pending invoices")).toBeVisible();
  });

  test("command 2: overdue above threshold renders filtered table", async ({ page }) => {
    await page.goto("/workspace");
    await page.waitForLoadState("networkidle");

    const input = page.locator('[data-testid="command-input"]');
    await input.fill("Show overdue invoices above $5,000.");
    await input.press("Enter");
    await page.waitForSelector(".canvas-block", { timeout: 10000 });

    await expect(page.locator('[data-testid="data-table"]')).toBeVisible({
      timeout: 5000,
    });
    await expect(page.locator("text=above $5,000")).toBeVisible();
  });

  test("command 3: comparison renders metrics, chart and insight", async ({ page }) => {
    await page.goto("/workspace");
    await page.waitForLoadState("networkidle");

    const input = page.locator('[data-testid="command-input"]');
    await input.fill("Compare paid and overdue invoices this month.");
    await input.press("Enter");
    await page.waitForSelector(".canvas-block", { timeout: 10000 });

    await expect(page.locator('[data-testid="metric-grid"]')).toBeVisible({
      timeout: 5000,
    });
    await expect(page.locator('[data-testid="chart"]')).toBeVisible();
  });

  test("command 4: create invoice renders prefilled form", async ({ page }) => {
    await page.goto("/workspace");
    await page.waitForLoadState("networkidle");

    const input = page.locator('[data-testid="command-input"]');
    await input.fill(
      "Create an invoice for Northstar Labs for $8,500 due August 15 for onboarding support.",
    );
    await input.press("Enter");
    await page.waitForSelector(".canvas-block", { timeout: 10000 });

    await expect(page.locator("text=Create invoice")).toBeVisible({
      timeout: 5000,
    });
    await expect(page.locator("text=Northstar Labs")).toBeVisible();
  });

  test("command 5: mark invoice as paid renders receipt", async ({ page }) => {
    await page.goto("/workspace");
    await page.waitForLoadState("networkidle");

    await resetDemo();
    await page.reload();
    await page.waitForLoadState("networkidle");

    const input = page.locator('[data-testid="command-input"]');
    await input.fill("Mark invoice INV-2026-1047 as paid.");
    await input.press("Enter");
    await page.waitForSelector(".canvas-block", { timeout: 10000 });

    await expect(page.locator("text=Invoice updated")).toBeVisible({
      timeout: 5000,
    });
    await expect(page.getByText("Undo")).toBeVisible();
  });

  test("command 6: undo last update restores invoice", async ({ page }) => {
    await page.goto("/workspace");
    await page.waitForLoadState("networkidle");

    await resetDemo();
    await page.reload();
    await page.waitForLoadState("networkidle");

    let input = page.locator('[data-testid="command-input"]');
    await input.fill("Mark invoice INV-2026-1047 as paid.");
    await input.press("Enter");
    await page.waitForSelector(".canvas-block", { timeout: 10000 });

    input = page.locator('[data-testid="command-input"]');
    await input.fill("Undo the last invoice update.");
    await input.press("Enter");
    await page.waitForSelector(".canvas-block", { timeout: 10000 });

    await expect(page.locator("text=Invoice restored")).toBeVisible({
      timeout: 5000,
    });
  });

  test("command 7: delete invoice renders confirmation", async ({ page }) => {
    await page.goto("/workspace");
    await page.waitForLoadState("networkidle");

    await resetDemo();
    await page.reload();
    await page.waitForLoadState("networkidle");

    const input = page.locator('[data-testid="command-input"]');
    await input.fill("Delete invoice INV-2026-1052.");
    await input.press("Enter");
    await page.waitForSelector(".canvas-block", { timeout: 10000 });

    await expect(page.locator("text=Confirm deletion")).toBeVisible({
      timeout: 5000,
    });
    await expect(
      page.getByText("I understand this invoice will be removed"),
    ).toBeVisible();
    await expect(page.getByText("Delete invoice")).toBeVisible();
  });
});

test.describe("Sprint 13 — Error Surfaces", () => {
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

test.describe("Sprint 13 — Cross-page State", () => {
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

test.describe("Sprint 13 — Accessibility", () => {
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
