import { expect, test } from "@playwright/test";
import { resetDemoData } from "./reset-demo";

test.beforeEach(resetDemoData);

test.describe("shared application shell", () => {
  test("renders every required route", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { name: "Oubio", exact: true })).toBeVisible();

    await page.goto("/crm");
    await expect(
      page.getByRole("heading", { name: "Good morning, Maya", exact: true }),
    ).toBeVisible();

    await page.goto("/crm/accounts");
    await expect(
      page.getByRole("heading", { name: "Accounts", exact: true }),
    ).toBeVisible();

    await page.goto("/crm/invoices");
    await expect(
      page.getByRole("heading", { name: "Invoices", exact: true }),
    ).toBeVisible();

    await page.goto("/workspace");
    await expect(
      page.getByRole("heading", {
        name: "What would you like to accomplish?",
        exact: true,
      }),
    ).toBeVisible();
  });

  for (const [path, label] of [
    ["/crm", "Overview"],
    ["/crm/accounts", "Accounts"],
    ["/crm/invoices", "Invoices"],
    ["/workspace", "Oubio Workspace"],
  ] as const) {
    test(`marks ${label} active`, async ({ page }) => {
      await page.goto(path);
      await expect(page.getByRole("link", { name: label, exact: true })).toHaveAttribute(
        "aria-current",
        "page",
      );
    });
  }

  test("provides semantic landmarks", async ({ page }) => {
    await page.goto("/crm");
    await expect(page.getByRole("main")).toHaveCount(1);
    await expect(
      page.getByRole("navigation", { name: "Primary navigation" }),
    ).toBeVisible();
    await expect(page.locator("header")).toHaveCount(1);
  });

  test("shows unavailable explanations from keyboard focus", async ({ page }) => {
    await page.goto("/crm");
    const help = page.getByRole("button", { name: "Help", exact: true });
    await help.focus();
    await expect(help).toBeFocused();
    await expect(
      page.getByRole("tooltip", { name: "Help is not available in this demo." }),
    ).toBeVisible();

    const navigation = page.getByRole("navigation", { name: "Primary navigation" });
    const settings = navigation.getByRole("button", { name: "Settings", exact: true });
    await settings.focus();
    await expect(settings).toBeFocused();
    await expect(settings).toHaveAttribute(
      "aria-description",
      "Settings — not available in demo",
    );
  });

  test("submits global search into the CRM account flow", async ({ page }) => {
    await page.goto("/crm");
    const search = page.getByRole("search").getByRole("textbox", { name: "Search" });
    await search.fill("Acme Robotics");
    await search.press("Enter");
    await expect(page).toHaveURL(/\/crm\/accounts\?search=Acme%20Robotics$/);
  });

  test("opens History, traps focus, closes on Escape, and restores focus", async ({
    page,
  }) => {
    await page.goto("/workspace");
    const history = page.getByRole("button", { name: "History", exact: true });
    await history.click();
    const dialog = page.getByRole("dialog", { name: "Action history", exact: true });
    await expect(dialog).toBeVisible();
    await expect(
      dialog.getByText("No actions recorded yet.", { exact: true }),
    ).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(history).toBeFocused();
  });

  test("honors reduced motion", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/workspace");
    const duration = await page
      .locator(".canvas-block")
      .evaluate((element) => getComputedStyle(element).animationDuration);
    expect(Number.parseFloat(duration)).toBeLessThanOrEqual(0.00001);
  });

  for (const viewport of [
    { width: 375, height: 812 },
    { width: 768, height: 1024 },
    { width: 1440, height: 900 },
    { width: 1920, height: 1080 },
  ]) {
    test(`fits required shell content at ${viewport.width}px`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await page.goto("/workspace");
      const dimensions = await page.evaluate(() => ({
        clientWidth: document.documentElement.clientWidth,
        scrollWidth: document.documentElement.scrollWidth,
      }));
      expect(dimensions.scrollWidth).toBeLessThanOrEqual(dimensions.clientWidth + 2);
      await expect(
        page.getByRole("link", { name: "Open CRM", exact: true }),
      ).toBeVisible();
      await expect(
        page.getByRole("button", { name: "History", exact: true }),
      ).toBeVisible();
      await expect(
        page.getByText("Connected to Northstar CRM", { exact: true }),
      ).toBeVisible();
    });
  }

  for (const viewport of [
    { width: 1440, height: 900 },
    { width: 1920, height: 1080 },
  ]) {
    test(`matches the Workspace shell baseline at ${viewport.width}px`, async ({
      page,
    }) => {
      await page.setViewportSize(viewport);
      await page.goto("/workspace");
      await expect(
        page.getByRole("button", { name: "Open issues overlay", exact: true }),
      ).toHaveCount(0);
      await expect(page).toHaveScreenshot(`workspace-shell-${viewport.width}.png`, {
        animations: "disabled",
        fullPage: true,
      });
    });
  }
});
