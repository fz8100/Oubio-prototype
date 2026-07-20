import { expect, test } from "@playwright/test";
import { resetDemoData } from "./reset-demo";

test.beforeEach(resetDemoData);

test.describe("CRM dashboard", () => {
  test("renders computed metrics and accessible dashboard sections", async ({ page }) => {
    await page.goto("/crm");

    await expect(page.getByRole("heading", { name: "Good morning, Maya" })).toBeVisible();
    await expect(page.getByText("$58,300", { exact: true })).toBeVisible();
    await expect(page.getByText("$57,850", { exact: true })).toBeVisible();
    await expect(page.getByText("$28,250", { exact: true }).first()).toBeVisible();
    await expect(page.getByText("9 invoices", { exact: true })).toBeVisible();
    await expect(page.getByText("4 invoices", { exact: true })).toBeVisible();

    const period = page.getByRole("group", { name: "Dashboard period" });
    await expect(period.getByRole("button", { name: "This month" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );

    for (const heading of [
      "Revenue trend",
      "Receivables by status",
      "Invoice overview",
      "Accounts needing attention",
      "Recent invoices",
    ]) {
      await expect(page.getByText(heading, { exact: true })).toBeVisible();
    }
  });

  test("opens the correct recent invoice from keyboard and isolates its action", async ({
    page,
  }) => {
    await page.goto("/crm");

    const row = page.getByRole("row").filter({ hasText: "INV-2026-1054" });
    await expect(row).toContainText("Nova Retail");
    await row.focus();
    await row.press("Enter");

    const dialog = page.getByRole("dialog", { name: "Edit invoice" });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByLabel("Invoice")).toHaveValue("INV-2026-1054");
    await expect(dialog.getByLabel("Account")).toHaveValue(/.+/);
    await expect(dialog.getByLabel("Description")).toHaveValue("Analytics module");
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();

    await page.getByRole("button", { name: "Edit INV-2026-1054" }).click();
    await expect(dialog).toBeVisible();
    await expect(dialog).toHaveCount(1);
  });

  test("navigates status overview to the matching selected invoice filter", async ({
    page,
  }) => {
    await page.goto("/crm");
    await page.getByRole("link", { name: /Overdue 4 \$28,250/ }).click();
    await expect(page).toHaveURL(/\/crm\/invoices\?status=Overdue$/);
    await expect(
      page.getByRole("button", { name: "Overdue", exact: true }),
    ).toHaveAttribute("aria-pressed", "true");
  });

  test("preserves the complete layout while loading and retries an API error", async ({
    page,
  }) => {
    let releaseResponse: (() => void) | undefined;
    const responseGate = new Promise<void>((resolve) => {
      releaseResponse = resolve;
    });
    await page.route("**/api/dashboard", async (route) => {
      await responseGate;
      await route.continue();
    });

    const navigation = page.goto("/crm");
    await expect(page.locator(".animate-pulse")).toBeVisible();
    await expect(page.locator(".animate-pulse > div")).toHaveCount(5);
    releaseResponse?.();
    await navigation;
    await expect(page.getByText("Recent invoices", { exact: true })).toBeVisible();

    await page.unroute("**/api/dashboard");
    let shouldFail = true;
    await page.route("**/api/dashboard", async (route) => {
      if (shouldFail) {
        await route.fulfill({
          status: 500,
          contentType: "application/json",
          body: JSON.stringify({
            ok: false,
            error: { code: "TEST_ERROR", message: "Test failure" },
          }),
        });
        return;
      }
      await route.continue();
    });

    await page.reload();
    await expect(page.getByText("Test failure", { exact: true })).toBeVisible();
    shouldFail = false;
    await page.getByRole("button", { name: "Retry" }).click();
    await expect(page.getByText("Recent invoices", { exact: true })).toBeVisible();
  });

  for (const viewport of [
    { width: 375, height: 812 },
    { width: 768, height: 1024 },
    { width: 1440, height: 900 },
    { width: 1920, height: 1080 },
  ]) {
    test(`does not clip dashboard content at ${viewport.width}px`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await page.goto("/crm");
      await expect(page.getByText("Recent invoices", { exact: true })).toBeVisible();
      const dimensions = await page.evaluate(() => ({
        clientWidth: document.documentElement.clientWidth,
        scrollWidth: document.documentElement.scrollWidth,
      }));
      expect(dimensions.scrollWidth).toBeLessThanOrEqual(dimensions.clientWidth + 2);
    });
  }

  for (const viewport of [
    { width: 1440, height: 900 },
    { width: 1920, height: 1080 },
  ]) {
    test(`matches the dashboard baseline at ${viewport.width}px`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await page.goto("/crm");
      await expect(page.getByText("Recent invoices", { exact: true })).toBeVisible();
      await expect(page).toHaveScreenshot(`crm-dashboard-${viewport.width}.png`, {
        animations: "disabled",
        fullPage: true,
      });
    });
  }
});
