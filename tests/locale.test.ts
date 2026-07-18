import { describe, it, expect } from "vitest";
import { t } from "@/locales";

describe("localization", () => {
  it("returns correct value for existing key", () => {
    expect(t("common.save")).toBe("Save");
  });

  it("returns correct value for nested key", () => {
    expect(t("navigation.workspace")).toBe("Oubio Workspace");
  });

  it("interpolates parameters", () => {
    expect(t("crmDashboard.atRiskCount", { count: 1 })).toBe("1 at risk");
  });

  it("interpolates multiple parameters", () => {
    expect(t("accounts.accountCount", { count: 5 })).toBe("5 accounts");
  });

  it("uses a localized fallback instead of shipping a raw missing key", () => {
    // @ts-expect-error testing unknown namespace
    const result = t("nonexistent.key");
    expect(result).toBe("Translation unavailable.");
  });

  it("covers all namespaces", () => {
    // Verify each namespace has at least one key accessible
    expect(t("common.appName")).toBeTruthy();
    expect(t("navigation.overview")).toBeTruthy();
    expect(t("crmDashboard.eyebrow")).toBeTruthy();
    expect(t("accounts.title")).toBeTruthy();
    expect(t("invoices.title")).toBeTruthy();
    expect(t("workspace.pageTitle")).toBeTruthy();
    expect(t("canvas.pendingInvoices")).toBeTruthy();
    expect(t("history.title")).toBeTruthy();
    expect(t("errors.validationError")).toBeTruthy();
    expect(t("demo.demoDataIndicator")).toBeTruthy();
  });
});
