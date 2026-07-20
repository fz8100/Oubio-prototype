import { expect, test } from "@playwright/test";
import { resetDemoData } from "./reset-demo";

test.beforeEach(resetDemoData);

test.describe("CRM accounts", () => {
  test("combines normalized search, status, and deterministic sort in the URL", async ({
    page,
  }) => {
    await page.goto("/crm/accounts?search=%20%20Acme%20%20&status=Active&sort=mrr_desc");

    await expect(page.getByRole("heading", { name: "Accounts" })).toBeVisible();
    await expect(page.getByText("1 accounts", { exact: true })).toBeVisible();
    await expect(
      page.getByRole("row").filter({ hasText: "Acme Robotics" }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Active", exact: true }),
    ).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByLabel("Sort accounts")).toHaveValue("mrr_desc");

    await page.getByRole("button", { name: "Clear filters" }).click();
    await expect(page).toHaveURL(/\/crm\/accounts\?sort=mrr_desc$/);
    await expect(page.getByText("8 accounts", { exact: true })).toBeVisible();
  });

  test("filters by contact email and offers clear recovery for no results", async ({
    page,
  }) => {
    await page.goto("/crm/accounts");
    const search = page.getByRole("search").getByRole("textbox", {
      name: "Search accounts...",
    });
    await search.fill("mia@novaretail.example");
    await expect(page.getByText("Nova Retail", { exact: true })).toBeVisible();

    await search.fill("missing-account");
    await expect(page.getByText("No accounts found.", { exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "Clear filters" })).toBeVisible();
  });

  test("validates required, email, and exact money inputs without sending a request", async ({
    page,
  }) => {
    let patchCount = 0;
    await page.route("**/api/accounts/*", async (route) => {
      if (route.request().method() === "PATCH") patchCount += 1;
      await route.continue();
    });
    await page.goto("/crm/accounts");
    await page.getByRole("button", { name: "Edit Acme Robotics" }).click();
    const dialog = page.getByRole("dialog", { name: "Edit account" });

    await dialog.getByLabel("Account name").fill("   ");
    await dialog.getByLabel("Contact email").fill("invalid");
    await dialog.getByLabel("MRR").fill("1e3");
    await dialog.getByRole("button", { name: "Save changes" }).click();

    await expect(dialog.getByText("Required", { exact: true })).toBeVisible();
    await expect(
      dialog.getByText("Enter a valid email address", { exact: true }),
    ).toBeVisible();
    await expect(
      dialog.getByText("Enter a valid non-negative dollar amount", { exact: true }),
    ).toBeVisible();
    expect(patchCount).toBe(0);
  });

  test("retains edits on a typed conflict and can reload the current record", async ({
    page,
  }) => {
    await page.route("**/api/accounts/*", async (route) => {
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
            message: "This record was changed by another action.",
            recovery: "Reload the record and re-apply your changes.",
          },
        }),
      });
    });
    await page.goto("/crm/accounts");
    await page.getByRole("button", { name: "Edit Acme Robotics" }).click();
    const dialog = page.getByRole("dialog", { name: "Edit account" });
    const industry = dialog.getByLabel("Industry");
    await industry.fill("Updated locally");
    await dialog.getByRole("button", { name: "Save changes" }).click();

    await expect(dialog.getByRole("alert")).toContainText(
      "This record was changed by another action.",
    );
    await expect(industry).toHaveValue("Updated locally");
    await page.unroute("**/api/accounts/*");
    await dialog.getByRole("button", { name: "Reload record" }).click();
    await expect(industry).toHaveValue("Manufacturing");
  });

  test("saves once, refreshes the row, toasts, and restores focus", async ({ page }) => {
    await page.goto("/crm/accounts");
    const opener = page.getByRole("button", { name: "Edit Acme Robotics" });
    await opener.click();
    const dialog = page.getByRole("dialog", { name: "Edit account" });
    await expect(dialog.getByText("Record version 1", { exact: true })).toBeVisible();
    await dialog.getByLabel("Industry").fill("Automation Software");
    await dialog.getByRole("button", { name: "Save changes" }).click();

    await expect(dialog).toBeHidden();
    await expect(
      page.getByRole("alert").filter({ hasText: "Account saved successfully." }),
    ).toHaveText("Account saved successfully.");
    await expect(opener).toBeFocused();

    await opener.click();
    await expect(dialog.getByText("Record version 2", { exact: true })).toBeVisible();
    await expect(dialog.getByLabel("Industry")).toHaveValue("Automation Software");
  });

  test("invalidates an already-cached invoice account name after rename", async ({
    page,
  }) => {
    await page.goto("/crm/invoices");
    await expect(page.getByText("Acme Robotics", { exact: true }).first()).toBeVisible();
    await page.getByRole("link", { name: "Accounts", exact: true }).click();
    await page.getByRole("button", { name: "Edit Acme Robotics" }).click();
    const dialog = page.getByRole("dialog", { name: "Edit account" });
    await dialog.getByLabel("Account name").fill("Acme Robotics Demo");
    await dialog.getByRole("button", { name: "Save changes" }).click();
    await expect(dialog).toBeHidden();

    await page.getByRole("link", { name: "Invoices", exact: true }).click();
    await expect(
      page.getByText("Acme Robotics Demo", { exact: true }).first(),
    ).toBeVisible();
    await expect(page.getByText("Acme Robotics", { exact: true })).toHaveCount(0);
  });

  test("retries a list API failure", async ({ page }) => {
    let shouldFail = true;
    await page.route("**/api/accounts?*", async (route) => {
      if (!shouldFail) {
        await route.continue();
        return;
      }
      await route.fulfill({
        status: 500,
        contentType: "application/json",
        body: JSON.stringify({
          ok: false,
          error: { code: "INTERNAL_ERROR", message: "Accounts are unavailable." },
        }),
      });
    });
    await page.goto("/crm/accounts");
    await expect(
      page.getByText("Accounts are unavailable.", { exact: true }),
    ).toBeVisible();
    shouldFail = false;
    await page.getByRole("button", { name: "Retry" }).click();
    await expect(page.getByText("8 accounts", { exact: true })).toBeVisible();
  });

  for (const viewport of [
    { width: 375, height: 812 },
    { width: 768, height: 1024 },
    { width: 1440, height: 900 },
  ]) {
    test(`keeps account controls and table within ${viewport.width}px`, async ({
      page,
    }) => {
      await page.setViewportSize(viewport);
      await page.goto("/crm/accounts");
      await expect(page.getByRole("heading", { name: "Accounts" })).toBeVisible();
      const dimensions = await page.evaluate(() => ({
        clientWidth: document.documentElement.clientWidth,
        scrollWidth: document.documentElement.scrollWidth,
      }));
      expect(dimensions.scrollWidth).toBeLessThanOrEqual(dimensions.clientWidth + 2);
    });
  }
});
