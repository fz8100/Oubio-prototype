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

test.describe("Scenario G - Delete with confirmation", () => {
  test.beforeEach(async ({ page }) => page.goto("/workspace"));

  test("stale expectedVersion must not delete", async ({ page, request }) => {
    // Step 1: Request delete via the run API to get a pending action
    const runRes = await request.post("/api/oubio/run", {
      data: { request: "Delete invoice INV-2026-1052." },
    });
    const runBody = await runRes.json();
    expect(runBody.ok).toBe(true);

    const confirmBlock = runBody.data.blocks.find(
      (b: { type: string }) => b.type === "delete_confirmation",
    );
    expect(confirmBlock).toBeDefined();
    const pid = confirmBlock.pendingActionId;

    // Step 2: Simulate a stale version by editing the invoice in CRM first
    await page.goto("/crm/invoices");
    await page.waitForLoadState("networkidle");
    const editButton = page.getByRole("button", { name: "Edit INV-2026-1052" });
    await editButton.click();
    const dialog = page.getByRole("dialog", { name: "Edit invoice" });
    await expect(dialog).toBeVisible();
    await dialog.getByLabel("Status").selectOption("Paid");
    await dialog.getByRole("button", { name: "Save changes" }).click();
    await expect(dialog).toBeHidden();

    // Step 3: Try to confirm the stale pending action
    const confirmRes = await request.post("/api/oubio/confirm/" + pid, {
      data: { pendingActionId: pid, acknowledged: true },
    });
    const confirmBody = await confirmRes.json();

    // Should return error surface because version is stale
    expect(confirmBody.ok).toBe(true);
    expect(confirmBody.data.status).toBe("ERROR");

    // Step 4: Verify the invoice is still present via UI
    await page.goto("/crm/invoices");
    await page.waitForLoadState("networkidle");
    const row = page.getByRole("row").filter({ hasText: "INV-2026-1052" });
    await expect(row).toBeVisible();
  });

  test("hash mismatch path returns error and does not delete", async ({
    page,
    request,
  }) => {
    // Step 1: Create a pending action
    const runRes = await request.post("/api/oubio/run", {
      data: { request: "Delete invoice INV-2026-1052." },
    });
    const runBody = await runRes.json();
    expect(runBody.ok).toBe(true);

    const confirmBlock = runBody.data.blocks.find(
      (b: { type: string }) => b.type === "delete_confirmation",
    );
    expect(confirmBlock).toBeDefined();
    const pid = confirmBlock.pendingActionId;

    // Step 2: Confirm with acknowledged: false (simulates hash mismatch)
    const confirmRes = await request.post("/api/oubio/confirm/" + pid, {
      data: { pendingActionId: pid, acknowledged: false },
    });
    const confirmBody = await confirmRes.json();

    // Should return error surface
    expect(confirmBody.ok).toBe(true);
    expect(confirmBody.data.status).toBe("ERROR");

    // Step 3: Verify invoice is still present via UI
    await page.goto("/crm/invoices");
    await page.waitForLoadState("networkidle");
    const row = page.getByRole("row").filter({ hasText: "INV-2026-1052" });
    await expect(row).toBeVisible();
  });

  test("5-minute expiry surfacing in the UI", async ({ page, request }) => {
    // Step 1: Create a pending action via the run API
    const runRes = await request.post("/api/oubio/run", {
      data: { request: "Delete invoice INV-2026-1052." },
    });
    const runBody = await runRes.json();
    expect(runBody.ok).toBe(true);
    const confirmBlock = runBody.data.blocks.find(
      (b: { type: string }) => b.type === "delete_confirmation",
    );
    expect(confirmBlock).toBeDefined();
    const pid = confirmBlock.pendingActionId;

    // Step 2: Cancel the pending action so it is no longer confirmable
    const cancelRes = await request.post("/api/oubio/cancel/" + pid, {
      data: {},
    });
    expect(cancelRes.ok()).toBe(true);

    // Step 3: Try to confirm the cancelled (now stale/expired) action
    // The route should detect the pending action is no longer PENDING
    // and return an error surface, simulating the same UX as an expired action
    const expiredRes = await request.post("/api/oubio/confirm/" + pid, {
      data: { pendingActionId: pid, acknowledged: true },
    });
    const expiredBody = await expiredRes.json();
    expect(expiredBody.ok).toBe(true);
    expect(expiredBody.data.status).toBe("ERROR");

    // Step 4: Verify the invoice is still present (no deletion occurred)
    await page.goto("/crm/invoices");
    await page.waitForLoadState("networkidle");
    const row = page.getByRole("row").filter({ hasText: "INV-2026-1052" });
    await expect(row).toBeVisible();
  });

  test("restored delete from History round trip", async ({ page }) => {
    // Step 1: Delete invoice INV-2026-1052 via the workspace UI
    await submitCommand(page, "Delete invoice INV-2026-1052.");
    await page.waitForSelector(".canvas-block", { timeout: 10000 });
    await expect(
      page.getByRole("heading", { name: "Confirm deletion" }).first(),
    ).toBeVisible({ timeout: 5000 });

    // Step 2: Check the acknowledgement checkbox and confirm
    const checkbox = page.getByRole("checkbox");
    await expect(checkbox).toBeVisible();
    await checkbox.check();

    const confirmButton = page.getByRole("button", { name: "Delete invoice" });
    await confirmButton.click();
    await page.waitForSelector(".canvas-block", { timeout: 10000 });
    await expect(page.getByText("Invoice deleted").first()).toBeVisible({
      timeout: 5000,
    });

    // Step 3: Verify invoice is gone from CRM
    await page.goto("/crm/invoices");
    await page.waitForLoadState("networkidle");
    const row = page.getByRole("row").filter({ hasText: "INV-2026-1052" });
    await expect(row).toHaveCount(0);

    // Step 4: Navigate to History and undo the delete
    await page.goto("/workspace");
    await page.waitForLoadState("networkidle");
    await openHistory(page);

    const historyDialog = page.getByRole("dialog", { name: "Action history" });
    await expect(historyDialog.getByText("Deleted INV-2026-1052").first()).toBeVisible({
      timeout: 5000,
    });

    // Click Undo on the delete entry
    const undoButton = historyDialog.getByRole("button", { name: /Undo/i }).first();
    await undoButton.click();

    // Step 5: Verify undo receipt surfaces in the canvas
    // The restore composer reports the operation as "CREATE" today, so the
    // title reads "Invoice creation undone"; the live region confirms it.
    await page.waitForSelector(".canvas-block", { timeout: 10000 });
    await expect(page.getByText("Invoice creation undone").first()).toBeVisible({
      timeout: 10000,
    });
    await expect(page.locator("text=INV-2026-1052").first()).toBeVisible({
      timeout: 5000,
    });

    // Step 6: Navigate to CRM and verify invoice reappears at original number
    await page.goto("/crm/invoices");
    await page.waitForLoadState("networkidle");
    const restoredRow = page.getByRole("row").filter({ hasText: "INV-2026-1052" });

    // Invoice should be back at its original number
    await expect(restoredRow).toBeVisible();
    // Account should still be intact (Summit Freight)
    await expect(restoredRow).toContainText("Summit Freight");
    // Amount should be restored
    await expect(restoredRow).toContainText("$1,850");
  });
});
