import "@testing-library/jest-dom/vitest";
import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import HomePage from "@/app/page";

// Mock next/headers cookies
vi.mock("next/headers", () => ({
  cookies: vi.fn(() => ({
    get: vi.fn(() => undefined),
  })),
}));

// Mock useRouter for client components
vi.mock("next/navigation", () => ({
  useRouter: vi.fn(() => ({
    push: vi.fn(),
    refresh: vi.fn(),
  })),
}));

describe("Landing page", () => {
  it("renders the app name and description", async () => {
    const Component = await HomePage();
    render(Component);
    expect(screen.getByText("Oubio")).toBeInTheDocument();
  });

  it("shows the Start Demo button", async () => {
    const Component = await HomePage();
    render(Component);
    const cta = screen.getByRole("button", { name: /start demo/i });
    expect(cta).toBeEnabled();
  });

  it("shows the session isolated badge (demo data badge removed)", async () => {
    const Component = await HomePage();
    render(Component);
    expect(screen.getByText("Your session is isolated")).toBeInTheDocument();
    expect(screen.queryByText("Demo data")).toBeNull();
  });

  it("does not show the old Overview or Oubio Workspace controls", async () => {
    const Component = await HomePage();
    render(Component);
    expect(screen.queryByText("Overview")).toBeNull();
    expect(screen.queryByText("Oubio Workspace")).toBeNull();
  });
});
