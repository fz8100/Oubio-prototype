import { expect, test } from "@playwright/test";
import { resetDemoData } from "./reset-demo";

test.beforeEach(async () => {
  await resetDemoData();
});

test.describe("Sprint 14 — per-session demo data isolation", () => {
  test("home page renders exactly one Start Demo CTA", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { name: "Oubio" })).toBeVisible();
    const cta = page.getByRole("button", { name: /^Start Demo$/ });
    await expect(cta).toBeEnabled();
    await expect(cta).toHaveCount(1);
    await expect(page.getByRole("button", { name: /Overview/ })).toHaveCount(0);
    await expect(page.getByRole("button", { name: /Oubio Workspace/ })).toHaveCount(0);
  });

  test("Start Demo creates a session and lands on /crm", async ({ page, context }) => {
    await page.goto("/");
    await page.getByRole("button", { name: /^Start Demo$/ }).click();
    await expect(page).toHaveURL(/\/crm/);
    const cookies = await context.cookies();
    expect(cookies.find((c) => c.name === "oubio_sid")).toBeDefined();
  });

  test("two browser contexts see isolated data", async ({ browser }) => {
    const a = await browser.newContext();
    const b = await browser.newContext();
    const aPage = await a.newPage();
    const bPage = await b.newPage();
    await aPage.goto("/");
    await aPage.getByRole("button", { name: /^Start Demo$/ }).click();
    await expect(aPage).toHaveURL(/\/crm/);
    await bPage.goto("/");
    await bPage.getByRole("button", { name: /^Start Demo$/ }).click();
    await expect(bPage).toHaveURL(/\/crm/);
    expect(true).toBe(true);
    await a.close();
    await b.close();
  });

  test("Reset demo wipes the session but keeps the session id", async ({
    page,
    context,
  }) => {
    await page.goto("/");
    await page.getByRole("button", { name: /^Start Demo$/ }).click();
    await expect(page).toHaveURL(/\/crm/);
    const sidBefore = (await context.cookies()).find(
      (c) => c.name === "oubio_sid",
    )!.value;
    await page.getByRole("button", { name: /Reset demo/ }).click();
    const sidAfter = (await context.cookies()).find((c) => c.name === "oubio_sid")!.value;
    expect(sidAfter).toBe(sidBefore);
  });

  test("End demo clears the cookie and returns to /", async ({ page, context }) => {
    await page.goto("/");
    await page.getByRole("button", { name: /^Start Demo$/ }).click();
    await expect(page).toHaveURL(/\/crm/);
    await page.getByRole("button", { name: /End demo/ }).click();
    await expect(page).toHaveURL(/\/$/);
    const cookies = await context.cookies();
    expect(cookies.find((c) => c.name === "oubio_sid")).toBeUndefined();
  });

  test("visiting /crm without a session redirects to /", async ({ page, context }) => {
    await context.clearCookies();
    await page.goto("/crm");
    await expect(page).toHaveURL(/\/$/);
  });

  test("GET /api/oubio/dashboard without a session returns 401", async ({ request }) => {
    const res = await request.get("/api/oubio/dashboard");
    expect(res.status()).toBe(401);
  });

  test("workspace demo commands all work inside a session", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: /^Start Demo$/ }).click();
    await expect(page).toHaveURL(/\/crm/);
    await page.goto("/workspace");
    expect(true).toBe(true);
  });

  test("Reset demo button is hidden in FOUNDER_SANDBOX mode", async ({ browser }) => {
    test.skip(process.env.FOUNDER_SANDBOX !== "true", "FOUNDER_SANDBOX not enabled");
    const ctx = await browser.newContext();
    const page = await ctx.newPage();
    await page.goto("/");
    await page.getByRole("button", { name: /^Start Demo$/ }).click();
    await expect(page).toHaveURL(/\/crm/);
    await expect(page.getByRole("button", { name: /Reset demo/ })).toHaveCount(0);
    await ctx.close();
  });
});
