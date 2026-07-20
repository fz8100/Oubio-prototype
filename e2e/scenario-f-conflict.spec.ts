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

async function openHistory(page: Page) {
  await page
    .getByRole("button", { name: /History/ })
    .first()
    .click();
  await expect(page.getByRole("dialog", { name: "Action history" })).toBeVisible();
}

test.describe("Scenario F — Undo conflict after manual CRM edit", () => {
  test.beforeEach(async ({ page }) => page.goto("/workspace"));

  test("blocks undo and renders ManualReview when CRM edits after Oubio action", async ({
    page,
  }) => {
    // Step 1: Oubio marks INV-2026-1047 as paid
    await submitCommand(page, "Mark invoice INV-2026-1047 as paid.");
    const canvas = page.getByRole("region", { name: "Oubio Canvas" });
    await expect(canvas.getByText("Invoice updated").first()).toBeVisible();

    // Step 2: Navigate to CRM and edit the invoice amount
    await page.getByRole("link", { name: "Invoices", exact: true }).click();
    await page.waitForURL(/\/crm\/invoices/);

    const editButton = page.getByRole("button", { name: "Edit INV-2026-1047" });
    await editButton.click();
    const dialog = page.getByRole("dialog", { name: "Edit invoice" });
    await expect(dialog).toBeVisible();

    // Verify current state: Paid, $10,800
    await expect(dialog.getByLabel("Status")).toHaveValue("Paid");
    await expect(dialog.getByLabel("Amount")).toHaveValue("10800");

    // Change amount to $11,250
    await dialog.getByLabel("Amount").fill("11250");
    await dialog.getByRole("button", { name: "Save changes" }).click();
    await expect(dialog).toBeHidden();

    // Step 3: Verify CRM shows $11,250
    const invoiceRow = page.getByRole("row").filter({ hasText: "INV-2026-1047" });
    await expect(invoiceRow).toContainText("$11,250");

    // Step 4: Return to Workspace
    await page.getByRole("link", { name: "Workspace", exact: true }).click();
    await page.waitForURL(/\/workspace/);

    // Step 5: Request undo — this should be blocked
    await submitCommand(page, "Undo the last invoice update.");
    await expect(canvas.getByText("Undo requires manual review").first()).toBeVisible({
      timeout: 10000,
    });

    // Step 6: Verify ManualReview content
    await expect(
      canvas.getByText(
        "Oubio did not undo this action because doing so could overwrite a newer CRM change.",
      ),
    ).toBeVisible();

    // Three-column comparison visible
    await expect(canvas.getByText("Before Oubio")).toBeVisible();
    await expect(canvas.getByText("After Oubio")).toBeVisible();
    await expect(canvas.getByText("Current CRM state")).toBeVisible();

    // Changed after action
    await expect(canvas.getByText("Changed after Oubio action")).toBeVisible();

    // Open invoice in CRM button
    await expect(
      canvas.getByRole("button", { name: "Open invoice in CRM" }),
    ).toBeVisible();

    // No force undo button
    const forceUndoButton = canvas.getByRole("button", { name: /force undo/i });
    await expect(forceUndoButton).toHaveCount(0);

    // Step 7: Verify History shows blocked item
    await openHistory(page);
    const historyDialog = page.getByRole("dialog", { name: "Action history" });

    // History should show the blocked item
    await expect(historyDialog.getByText("Undo blocked for INV-2026-1047")).toBeVisible({
      timeout: 5000,
    });
    await expect(
      historyDialog.getByText("The record changed after Oubio's action"),
    ).toBeVisible();
    await expect(historyDialog.getByText("Review required").first()).toBeVisible();

    // Click "Review required" tab
    await historyDialog.getByRole("tab", { name: /Review required/ }).click();
    await expect(historyDialog.getByText("Undo blocked for INV-2026-1047")).toBeVisible();

    // Step 8: "Review in Canvas" reconstructs the ManualReview
    await historyDialog.getByRole("button", { name: "Review in Canvas" }).first().click();

    // Dialog closes, canvas shows review
    await expect(canvas.getByText("Undo requires manual review").first()).toBeVisible({
      timeout: 5000,
    });

    // Step 9: Navigate to CRM to verify data preservation
    await page.getByRole("link", { name: "Invoices", exact: true }).click();
    await page.waitForURL(/\/crm\/invoices/);

    // INV-2026-1047 should still be Paid, $11,250
    const verifyRow = page.getByRole("row").filter({ hasText: "INV-2026-1047" });
    await expect(verifyRow).toContainText("$11,250");
    await expect(verifyRow).toContainText("Paid");
  });

  test("does not overwrite CRM data when undo is blocked", async ({ page }) => {
    // Step 1: Oubio marks INV-2026-1047 as paid
    await submitCommand(page, "Mark invoice INV-2026-1047 as paid.");
    const canvas = page.getByRole("region", { name: "Oubio Canvas" });
    await expect(canvas.getByText("Invoice updated").first()).toBeVisible();

    // Step 2: CRM manual edit changes amount
    await page.getByRole("link", { name: "Invoices", exact: true }).click();
    await page.waitForURL(/\/crm\/invoices/);
    await page.getByRole("button", { name: "Edit INV-2026-1047" }).click();
    const dialog = page.getByRole("dialog", { name: "Edit invoice" });
    await dialog.getByLabel("Amount").fill("11250");
    await dialog.getByRole("button", { name: "Save changes" }).click();

    // Step 3: Back to workspace, trigger blocked undo
    await page.getByRole("link", { name: "Workspace", exact: true }).click();
    await page.waitForURL(/\/workspace/);
    await submitCommand(page, "Undo the last invoice update.");
    await expect(canvas.getByText("Undo requires manual review").first()).toBeVisible({
      timeout: 10000,
    });

    // Step 4: Verify CRM data is unchanged by the blocked undo
    await page.getByRole("link", { name: "Invoices", exact: true }).click();
    await page.waitForURL(/\/crm\/invoices/);

    // Still $11,250, still Paid
    const row = page.getByRole("row").filter({ hasText: "INV-2026-1047" });
    await expect(row).toContainText("$11,250");
    await expect(row).toContainText("Paid");

    // It is NOT restored to Pending/$10,800
    await expect(row).not.toContainText("$10,800");
    await expect(row).not.toContainText("Pending");
  });

  test("shows error when no eligible action to undo", async ({ page }) => {
    // No prior actions — undo should fail gracefully
    await submitCommand(page, "Undo the last invoice update.");
    await expect(page.getByText("No eligible action found to undo.")).toBeVisible({
      timeout: 10000,
    });
  });
});
