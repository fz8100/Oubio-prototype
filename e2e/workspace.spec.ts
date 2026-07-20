import { expect, test } from "@playwright/test";
import { resetDemoData } from "./reset-demo";

test.beforeEach(resetDemoData);

test.describe("Oubio workspace", () => {
  test("starts as a product workspace with four keyboard-operable task cards", async ({
    page,
  }) => {
    await page.goto("/workspace");
    await expect(
      page.getByRole("heading", { name: "What would you like to accomplish?" }),
    ).toBeVisible();

    for (const label of [
      "Review pending invoices",
      "Compare receivables",
      "Create an invoice",
      "Update a record safely",
    ]) {
      const task = page.getByRole("button", { name: new RegExp(`^${label}`) });
      await expect(task).toBeVisible();
      await task.focus();
      await expect(task).toBeFocused();
    }

    const bodyText = (await page.locator("body").innerText()).toLowerCase();
    for (const forbidden of ["chat", "assistant", "copilot", "conversation"]) {
      expect(bodyText).not.toContain(forbidden);
    }
    await expect(page.getByRole("status")).toHaveCount(1);
  });

  test("submits once through the shared task path and announces replacement concisely", async ({
    page,
  }) => {
    let requestCount = 0;
    let releaseRequest: (() => void) | undefined;
    const gate = new Promise<void>((resolve) => {
      releaseRequest = resolve;
    });
    await page.route("**/api/oubio/run", async (route) => {
      requestCount += 1;
      await gate;
      await route.continue();
    });
    await page.goto("/workspace");
    const task = page.getByRole("button", { name: /^Review pending invoices/ });
    await task.evaluate((button) => {
      if (button instanceof HTMLButtonElement) {
        button.click();
        button.click();
      }
    });
    await expect(page.getByText("Reviewing invoices...", { exact: true })).toBeVisible();
    expect(requestCount).toBe(1);
    releaseRequest?.();

    await expect(page.getByRole("heading", { name: "Pending invoices" })).toBeVisible();
    await expect(page.getByRole("status")).toHaveText("Canvas updated: Pending invoices");
    expect(requestCount).toBe(1);
  });

  test("preserves a failed command and retries the same request", async ({ page }) => {
    let shouldFail = true;
    await page.route("**/api/oubio/run", async (route) => {
      if (!shouldFail) {
        await route.continue();
        return;
      }
      await route.fulfill({
        status: 500,
        contentType: "application/json",
        body: JSON.stringify({
          ok: false,
          error: { code: "INTERNAL_ERROR", message: "Workspace request failed." },
        }),
      });
    });
    await page.goto("/workspace");
    const input = page.getByRole("textbox", {
      name: "Ask Oubio to find, create, update or review something...",
    });
    await input.fill("How many invoices are pending?");
    await input.press("Control+Enter");

    await expect(
      page
        .getByRole("region", { name: "Oubio Canvas" })
        .getByText("Workspace request failed.", { exact: true })
        .last(),
    ).toBeVisible();
    await expect(input).toHaveValue("How many invoices are pending?");
    shouldFail = false;
    await page.getByRole("button", { name: "Try again" }).click();
    await expect(page.getByRole("heading", { name: "Pending invoices" })).toBeVisible();
  });

  test("submits from the dock shortcut and clears only after success", async ({
    page,
  }) => {
    await page.goto("/workspace");
    const input = page.getByRole("textbox", {
      name: "Ask Oubio to find, create, update or review something...",
    });
    await input.fill("Compare paid and overdue invoices this month.");
    await input.press("Control+Enter");
    await expect(
      page.getByRole("heading", { name: /Paid vs Overdue.*July 2026/, level: 2 }),
    ).toBeVisible();
    await expect(input).toHaveValue("");
  });

  for (const viewport of [
    { width: 375, height: 812 },
    { width: 768, height: 1024 },
    { width: 1440, height: 900 },
    { width: 1920, height: 1080 },
  ]) {
    test(`keeps the Canvas scrollable and command dock visible at ${viewport.width}px`, async ({
      page,
    }) => {
      await page.setViewportSize(viewport);
      await page.goto("/workspace");
      const canvas = page.getByRole("region", { name: "Oubio Canvas" });
      const run = page.getByRole("button", { name: "Run command" });
      await expect(canvas).toBeVisible();
      await expect(run).toBeVisible();
      const runBox = await run.boundingBox();
      expect(runBox).not.toBeNull();
      expect((runBox?.y ?? viewport.height) + (runBox?.height ?? 0)).toBeLessThanOrEqual(
        viewport.height,
      );
      const dimensions = await page.evaluate(() => ({
        clientWidth: document.documentElement.clientWidth,
        scrollWidth: document.documentElement.scrollWidth,
      }));
      expect(dimensions.scrollWidth).toBeLessThanOrEqual(dimensions.clientWidth + 2);
    });
  }
});
