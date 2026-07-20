import { expect, test } from "@playwright/test";
import { resetDemoData } from "./reset-demo";

test.beforeEach(resetDemoData);

test.describe("CRM invoices", () => {
  test("follows valid URL filters, canonicalizes invalid values, and supports history", async ({
    page,
  }) => {
    await page.goto("/crm/invoices?status=Overdue");
    await expect(
      page.getByRole("button", { name: "Overdue", exact: true }),
    ).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByText("4 invoices", { exact: true })).toBeVisible();

    await page.getByRole("button", { name: "Pending", exact: true }).click();
    await expect(page).toHaveURL(/status=Pending/);
    await page.getByRole("button", { name: "Paid", exact: true }).click();
    await expect(page).toHaveURL(/status=Paid/);
    await page.goBack();
    await expect(page).toHaveURL(/status=Pending/);
    await expect(
      page.getByRole("button", { name: "Pending", exact: true }),
    ).toHaveAttribute("aria-pressed", "true");

    await page.goto("/crm/invoices?status=Unknown");
    await expect(page).toHaveURL(/\/crm\/invoices$/);
    await expect(page.getByRole("button", { name: "All", exact: true })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  });

  test("combines search and date-only filters with a derived amount summary", async ({
    page,
  }) => {
    await page.goto("/crm/invoices?from=2026-07-01&to=2026-07-31");
    await expect(page.getByLabel("From date")).toHaveValue("2026-07-01");
    await expect(page.getByLabel("To date")).toHaveValue("2026-07-31");
    await expect(page.getByText("9 invoices - $56,800", { exact: true })).toBeVisible();

    const search = page.getByRole("search").getByRole("textbox", {
      name: "Search invoices...",
    });
    await search.fill("1047");
    await expect(page.getByText("1 invoices - $10,800", { exact: true })).toBeVisible();
    await expect(page.getByText("INV-2026-1047", { exact: true })).toBeVisible();

    await page.getByRole("button", { name: "Clear filters" }).click();
    await expect(page).toHaveURL(/\/crm\/invoices$/);
    await expect(page.getByText("14 invoices - $85,050", { exact: true })).toBeVisible();
  });

  test("validates description, money, and date relationship without a request", async ({
    page,
  }) => {
    let patchCount = 0;
    await page.route("**/api/invoices/*", async (route) => {
      if (route.request().method() === "PATCH") patchCount += 1;
      await route.continue();
    });
    await page.goto("/crm/invoices");
    await page.getByRole("button", { name: "Edit INV-2026-1047" }).click();
    const dialog = page.getByRole("dialog", { name: "Edit invoice" });
    await expect(dialog.getByLabel("Issued")).toHaveValue("2026-07-01");
    await expect(dialog.getByLabel("Due")).toHaveValue("2026-07-22");
    await dialog.getByLabel("Description").fill(" ");
    await dialog.getByLabel("Amount").fill("1e3");
    await dialog.getByLabel("Issued").fill("2026-07-23");
    await dialog.getByRole("button", { name: "Save changes" }).click();

    await expect(dialog.getByText("Required", { exact: true })).toBeVisible();
    await expect(dialog.getByText("Enter a positive dollar amount")).toBeVisible();
    await expect(
      dialog.getByText("Due date must be on or after issue date"),
    ).toBeVisible();
    expect(patchCount).toBe(0);
  });

  test("retains edits on conflict and reloads by invoice identity", async ({ page }) => {
    await page.route("**/api/invoices/*", async (route) => {
      if (route.request().method() !== "PATCH") {
        await route.continue();
        return;
      }
      await route.fulfill({
        status: 409,
        contentType: "application/json",
        body: JSON.stringify({
          ok: false,
          error: {
            code: "CONFLICT",
            message: "This invoice changed.",
            recovery: "Reload the invoice.",
          },
        }),
      });
    });
    await page.goto("/crm/invoices");
    await page.getByRole("button", { name: "Edit INV-2026-1047" }).click();
    const dialog = page.getByRole("dialog", { name: "Edit invoice" });
    const amount = dialog.getByLabel("Amount");
    await amount.fill("11250");
    await dialog.getByRole("button", { name: "Save changes" }).click();
    await expect(dialog.getByRole("alert")).toContainText("This invoice changed.");
    await expect(amount).toHaveValue("11250");

    await page.unroute("**/api/invoices/*");
    await dialog.getByRole("button", { name: "Reload record" }).click();
    await expect(amount).toHaveValue("10800");
    await expect(dialog.getByLabel("Account")).toHaveValue(/.+/);
  });

  test("executes Scenario F and refreshes dashboard and account aggregates", async ({
    page,
  }) => {
    await page.goto("/crm");
    await expect(page.getByText("$57,850", { exact: true })).toBeVisible();
    await page.getByRole("link", { name: "Accounts", exact: true }).click();
    await expect(
      page.getByRole("row").filter({ hasText: "Nova Retail" }).getByRole("cell").nth(6),
    ).toHaveText("2");
    await page.getByRole("link", { name: "Invoices", exact: true }).click();

    const opener = page.getByRole("button", { name: "Edit INV-2026-1047" });
    await opener.click();
    const dialog = page.getByRole("dialog", { name: "Edit invoice" });
    await expect(dialog.getByText("Record version 1", { exact: true })).toBeVisible();
    await dialog.getByLabel("Status").selectOption("Paid");
    await dialog.getByLabel("Amount").fill("11250");
    await dialog.getByRole("button", { name: "Save changes" }).click();

    await expect(dialog).toBeHidden();
    await expect(
      page.getByRole("alert").filter({ hasText: "Invoice saved successfully." }),
    ).toHaveText("Invoice saved successfully.");
    await expect(opener).toBeFocused();
    await expect(
      page.getByRole("row").filter({ hasText: "INV-2026-1047" }),
    ).toContainText("$11,250");

    await opener.click();
    await expect(dialog.getByText("Record version 2", { exact: true })).toBeVisible();
    await expect(dialog.getByLabel("Status")).toHaveValue("Paid");
    await expect(dialog.getByLabel("Amount")).toHaveValue("11250");
    await page.keyboard.press("Escape");

    await page.getByRole("link", { name: "Overview", exact: true }).click();
    await expect(page.getByText("$47,050", { exact: true })).toBeVisible();
    await page.getByRole("link", { name: "Accounts", exact: true }).click();
    await expect(
      page.getByRole("row").filter({ hasText: "Nova Retail" }).getByRole("cell").nth(6),
    ).toHaveText("1");
  });

  test("retries an invoice list error", async ({ page }) => {
    let shouldFail = true;
    await page.route("**/api/invoices?*", async (route) => {
      if (!shouldFail) {
        await route.continue();
        return;
      }
      await route.fulfill({
        status: 500,
        contentType: "application/json",
        body: JSON.stringify({
          ok: false,
          error: { code: "INTERNAL_ERROR", message: "Invoices are unavailable." },
        }),
      });
    });
    await page.goto("/crm/invoices");
    await expect(
      page.getByText("Invoices are unavailable.", { exact: true }),
    ).toBeVisible();
    shouldFail = false;
    await page.getByRole("button", { name: "Retry" }).click();
    await expect(page.getByRole("heading", { name: "Invoices" })).toBeVisible();
  });

  for (const viewport of [
    { width: 375, height: 812 },
    { width: 768, height: 1024 },
    { width: 1440, height: 900 },
  ]) {
    test(`keeps invoice controls and table within ${viewport.width}px`, async ({
      page,
    }) => {
      await page.setViewportSize(viewport);
      await page.goto("/crm/invoices");
      await expect(page.getByRole("heading", { name: "Invoices" })).toBeVisible();
      const dimensions = await page.evaluate(() => ({
        clientWidth: document.documentElement.clientWidth,
        scrollWidth: document.documentElement.scrollWidth,
      }));
      expect(dimensions.scrollWidth).toBeLessThanOrEqual(dimensions.clientWidth + 2);
    });
  }
});
