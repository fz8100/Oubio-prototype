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
  await page.getByRole("button", { name: "History" }).click();
}

test.describe("History drawer", () => {
  test.beforeEach(async ({ page }) => page.goto("/workspace"));

  test("opens the drawer with a tab list and shows an empty state", async ({ page }) => {
    await openHistory(page);
    await expect(page.getByRole("heading", { name: "Action history" })).toBeVisible();
    await expect(page.getByText("No actions recorded yet.")).toBeVisible();
  });

  test("records an action, surfaces it in the list, and allows View in Canvas", async ({
    page,
  }) => {
    await submitCommand(page, "Mark invoice INV-2026-1047 as paid.");
    await expect(
      page.getByRole("region", { name: "Oubio Canvas" }).getByRole("heading", {
        name: "Invoice updated",
        level: 2,
      }),
    ).toBeVisible();

    await openHistory(page);
    await expect(page.getByText(/Marked INV-2026-1047 as Paid/)).toBeVisible();
    await expect(page.getByRole("button", { name: /View in Canvas/ })).toBeVisible();

    await page.getByRole("button", { name: /View in Canvas/ }).click();
    await expect(
      page.getByRole("region", { name: "Oubio Canvas" }).getByRole("heading", {
        name: "Invoice updated",
        level: 2,
      }),
    ).toBeVisible();
  });

  test("expanding an item shows the original request and affected fields", async ({
    page,
  }) => {
    await submitCommand(page, "Mark invoice INV-2026-1047 as paid.");
    await openHistory(page);
    await page.getByRole("button", { name: "Learn more" }).first().click();
    await expect(page.getByText("Mark invoice INV-2026-1047 as paid.")).toBeVisible();
    await expect(page.getByText("Pending", { exact: true }).first()).toBeVisible();
  });
});
