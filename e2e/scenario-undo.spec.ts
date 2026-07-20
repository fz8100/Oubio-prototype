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

test.describe("Oubio undo flow", () => {
  test.beforeEach(async ({ page }) => page.goto("/workspace"));

  test("undoes an invoice update and renders the undo receipt", async ({ page }) => {
    await submitCommand(page, "Mark invoice INV-2026-1047 as paid.");
    const canvas = page.getByRole("region", { name: "Oubio Canvas" });
    await expect(canvas.getByText("Invoice updated").first()).toBeVisible();

    // Open History and click Undo
    await openHistory(page);
    const undoButton = page
      .getByRole("dialog", { name: "Action history" })
      .getByRole("button", { name: "Undo" })
      .first();
    await expect(undoButton).toBeEnabled();
    await undoButton.click();

    // Wait for undo receipt — appears on canvas behind the dialog
    await expect(page.getByText("Invoice restored").first()).toBeVisible({
      timeout: 10000,
    });
    await expect(page.getByText("The original action is now reverted")).toBeVisible();
    await expect(page.getByText("INV-2026-1047").first()).toBeVisible();
  });

  test("undo button is disabled for ineligible actions", async ({ page }) => {
    await submitCommand(page, "Mark invoice INV-2026-1046 as paid.");
    await openHistory(page);

    const dialog = page.getByRole("dialog", { name: "Action history" });
    const undoButtons = dialog.getByRole("button", { name: "Undo" });
    await expect(undoButtons.first()).toBeDisabled();
  });

  test("History reflects REVERTED state after undo", async ({ page }) => {
    await submitCommand(page, "Mark invoice INV-2026-1047 as paid.");
    const canvas = page.getByRole("region", { name: "Oubio Canvas" });
    await expect(canvas.getByText("Invoice updated").first()).toBeVisible();

    // Undo via History
    await openHistory(page);
    const dialog = page.getByRole("dialog", { name: "Action history" });
    await dialog.getByRole("button", { name: "Undo" }).first().click();

    // Wait for undo to complete (canvas updates behind dialog)
    await expect(page.getByText("Invoice restored").first()).toBeVisible({
      timeout: 10000,
    });

    // Click "Undone" tab in the still-open dialog
    await dialog.getByRole("tab", { name: /Undone/ }).click();

    // Should show the reverted action
    await expect(dialog.getByText("INV-2026-1047").first()).toBeVisible({
      timeout: 5000,
    });
    await expect(dialog.getByText("Reverted").first()).toBeVisible();
  });
});
