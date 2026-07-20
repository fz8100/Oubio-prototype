import "@testing-library/jest-dom/vitest";
import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import HomePage from "@/app/page";

describe("Landing page", () => {
  it("renders the workspace entry as a real link, not an inert button", () => {
    render(<HomePage />);
    const link = screen.getByRole("link", { name: /open the oubio workspace/i });
    expect(link).toHaveAttribute("href", "/workspace");
  });

  it("disables the overview entry with an accessible explanation", () => {
    render(<HomePage />);
    const overview = screen.getByRole("button", { name: /overview/i });
    expect(overview).toBeDisabled();
    expect(overview).toHaveAccessibleName(
      /overview is not available in this prototype/i,
    );
  });
});
