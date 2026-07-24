import React from "react";
import "@testing-library/jest-dom/vitest";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Markdown } from "@/components/canvas/Markdown";

describe("Markdown renderer", () => {
  it("renders bold, italic, and inline code as real elements", () => {
    const { container } = render(
      <Markdown text="This is **bold**, this is *italic*, and `code`." />,
    );
    const strong = container.querySelector("strong");
    expect(strong).not.toBeNull();
    expect(strong!.textContent).toBe("bold");
    const em = container.querySelector("em");
    expect(em).not.toBeNull();
    expect(em!.textContent).toBe("italic");
    const code = container.querySelector("code");
    expect(code).not.toBeNull();
    expect(code!.textContent).toBe("code");
  });

  it("renders an unordered list as <ul><li>", () => {
    const { container } = render(
      <Markdown text={"Options:\n- First\n- Second\n- Third"} />,
    );
    const ul = container.querySelector("ul");
    expect(ul).not.toBeNull();
    const items = container.querySelectorAll("ul > li");
    expect(items).toHaveLength(3);
    expect(items[0]!.textContent).toBe("First");
    expect(items[2]!.textContent).toBe("Third");
  });

  it("renders an ordered list as <ol><li>", () => {
    const { container } = render(
      <Markdown text={"1. One\n2. Two"} />,
    );
    const ol = container.querySelector("ol");
    expect(ol).not.toBeNull();
    expect(container.querySelectorAll("ol > li")).toHaveLength(2);
  });

  it("renders a GFM table with header and body rows", () => {
    const md = [
      "| Invoice | Amount |",
      "|---|---|",
      "| INV-2026-1047 | $10,800 |",
      "| INV-2026-1043 | $15,200 |",
    ].join("\n");
    const { container } = render(<Markdown text={md} />);
    const table = container.querySelector("table");
    expect(table).not.toBeNull();
    const headers = container.querySelectorAll("thead th");
    expect(headers).toHaveLength(2);
    expect(headers[0]!.textContent).toBe("Invoice");
    const bodyRows = container.querySelectorAll("tbody tr");
    expect(bodyRows).toHaveLength(2);
    expect(screen.getByText("INV-2026-1047")).toBeInTheDocument();
    expect(screen.getByText("$15,200")).toBeInTheDocument();
  });

  it("renders headings at the correct emphasis", () => {
    render(<Markdown text={"### Key observations\n\nBody text."} />);
    expect(screen.getByText("Key observations")).toBeInTheDocument();
    expect(screen.getByText("Body text.")).toBeInTheDocument();
  });

  it("never interprets raw HTML — angle brackets render as text", () => {
    const { container } = render(
      <Markdown text={"Hello <script>alert('x')</script> world"} />,
    );
    // The literal text is present; no <script> element is created.
    expect(container.textContent).toContain("<script>alert('x')</script>");
    expect(container.querySelector("script")).toBeNull();
  });

  it("renders plain prose as a paragraph, preserving text", () => {
    render(<Markdown text="I'm Oubio's analyst agent, here to help." />);
    expect(
      screen.getByText("I'm Oubio's analyst agent, here to help."),
    ).toBeInTheDocument();
  });
});
