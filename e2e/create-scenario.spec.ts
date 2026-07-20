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

test.describe("Oubio Scenario D - create invoice", () => {
  test.beforeEach(async ({ page }) => page.goto("/workspace"));

  test("renders the editable invoice create form with exact prefill", async ({
    page,
  }) => {
    await submitCommand(
      page,
      "Create an invoice for Northstar Labs for $8,500 due August 15 for onboarding support.",
    );

    await expect(
      page.getByRole("region", { name: "Oubio Canvas" }).getByRole("heading", {
        name: "Create invoice",
        level: 2,
      }),
    ).toBeVisible();
    const accountSelect = page.getByLabel("Account", { exact: true });
    await expect(accountSelect).toHaveValue(/.+/);
    const selectedAccount = await accountSelect.locator("option:checked").textContent();
    expect(selectedAccount).toBe("Northstar Labs");
    await expect(page.getByLabel("Amount (USD)")).toHaveValue(/8,?500/);
    await expect(page.getByLabel("Due date")).toHaveValue("2026-08-15");
    await expect(page.getByLabel("Status", { exact: true })).toHaveValue("Pending");
    await expect(page.getByLabel("Description", { exact: true })).toHaveValue(
      /onboarding support/,
    );
  });

  test("edits the form, submits, and renders a ChangeReceipt", async ({ page }) => {
    await submitCommand(
      page,
      "Create an invoice for Northstar Labs for $8,500 due August 15 for onboarding support.",
    );

    const description = page.getByLabel("Description", { exact: true });
    await description.fill("Edited description from the form");
    const amount = page.getByLabel("Amount (USD)");
    await amount.fill("9,200");
    await page.getByRole("button", { name: "Create invoice" }).click();

    await expect(
      page.getByRole("region", { name: "Oubio Canvas" }).getByRole("heading", {
        name: "Invoice created",
        level: 2,
      }),
    ).toBeVisible();
    await expect(page.getByText(/Edited description from the form/)).toBeVisible();
    await expect(page.getByText("$9,200.00")).toBeVisible();
  });
});
