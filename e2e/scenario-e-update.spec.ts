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

test.describe("Oubio Scenario E — mark invoice as paid", () => {
  test.beforeEach(async ({ page }) => page.goto("/workspace"));

  test("changes Pending to Paid and renders the update receipt", async ({ page }) => {
    await submitCommand(page, "Mark invoice INV-2026-1047 as paid.");
    const canvas = page.getByRole("region", { name: "Oubio Canvas" });
    await expect(
      canvas.getByRole("heading", {
        name: "Invoice updated",
        level: 2,
      }),
    ).toBeVisible();
    await expect(canvas.getByText("Pending", { exact: true })).toBeVisible();
    await expect(canvas.getByText("Paid", { exact: true }).first()).toBeVisible();
    await expect(
      canvas.getByText("INV-2026-1047", { exact: true }).first(),
    ).toBeVisible();
  });

  test("renders an error surface when the invoice number is unknown", async ({
    page,
  }) => {
    await submitCommand(page, "Mark invoice INV-2099-0001 as paid.");
    const canvas = page.getByRole("region", { name: "Oubio Canvas" });
    await expect(
      canvas.getByText("Invoice INV-2099-0001 was not found.").first(),
    ).toBeVisible();
  });
});
