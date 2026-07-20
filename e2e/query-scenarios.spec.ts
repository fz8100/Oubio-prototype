import { expect, test, type Page } from "@playwright/test";
import { resetDemoData } from "./reset-demo";

test.beforeEach(resetDemoData);

async function submitCommand(page: Page, command: string) {
  const input = page.getByRole("textbox", {
    name: "Ask Oubio to find, create, update or review something...",
  });
  await input.fill(command);
  await input.press("Control+Enter");
}

test.describe("Oubio canonical query scenarios", () => {
  test.beforeEach(async ({ page }) => page.goto("/workspace"));

  test("Scenario A renders exact live pending-invoice results", async ({ page }) => {
    await submitCommand(page, "How many invoices are pending?");

    await expect(page.getByRole("heading", { name: "Pending invoices" })).toBeVisible();
    await expect(page.getByText("5 pending invoices totaling $29,600")).toBeVisible();
    await expect(page.getByText("$29,600", { exact: true })).toHaveCount(2);
    await expect(page.getByRole("row")).toHaveCount(6);
  });

  test("Scenario B supports strict thresholding, empty results and clearing", async ({
    page,
  }) => {
    await submitCommand(page, "Show overdue invoices above $5,000.");

    await expect(
      page.getByRole("heading", { name: "Overdue invoices above $5,000" }),
    ).toBeVisible();
    await expect(page.getByText("2 invoices totaling $21,450")).toBeVisible();
    await expect(page.getByText("INV-2026-1054")).toBeVisible();
    await expect(page.getByText("INV-2026-1043")).toBeVisible();
    await expect(page.getByText("INV-2026-1049")).toHaveCount(0);

    await submitCommand(page, "Show overdue invoices above $100,000.");
    await expect(page.getByText("0 invoices totaling $0")).toBeVisible();
    await expect(page.getByText("No invoices match the filter.")).toBeVisible();

    await page.getByRole("button", { name: "Clear filters" }).click();
    await expect(page.getByRole("heading", { name: "Overdue invoices" })).toBeVisible();
    await expect(page.getByText("4 invoices totaling $28,250")).toBeVisible();
    await expect(page.getByText("INV-2026-1049")).toBeVisible();
  });

  test("Scenario C renders exact current-month metrics and computed chart insight", async ({
    page,
  }) => {
    await submitCommand(page, "Compare paid and overdue invoices this month.");

    await expect(
      page.getByRole("heading", { name: "Paid vs Overdue - July 2026" }),
    ).toBeVisible();
    for (const value of ["1 / $5,600", "2 / $19,700", "$56,800"]) {
      await expect(page.getByText(value, { exact: true })).toBeVisible();
    }
    await expect(page.getByText(/34\.7% of this month's invoiced amount/)).toBeVisible();
    await expect(page.getByText("Paid: Amount $5,600")).toBeAttached();
    await expect(page.getByText("Overdue: Amount $19,700")).toBeAttached();
  });

  test("malformed money and unsupported requests produce honest guidance", async ({
    page,
  }) => {
    await submitCommand(page, "Show overdue invoices above bananas");
    await expect(
      page
        .getByRole("region", { name: "Oubio Canvas" })
        .getByRole("paragraph")
        .filter({ hasText: /valid positive dollar threshold/i }),
    ).toBeVisible();
    await expect(page.getByRole("button", { name: "Try again" })).toHaveCount(0);

    await submitCommand(page, "Forecast next year's weather");
    await expect(
      page.getByRole("heading", { name: "Request not supported", level: 2 }),
    ).toBeVisible();
    await expect(page.getByText("Try one of the example commands above.")).toBeVisible();
  });
});
