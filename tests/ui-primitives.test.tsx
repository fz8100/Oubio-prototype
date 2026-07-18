import React from "react";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Tabs } from "@/components/ui/Tabs";

describe("shared accessible primitives", () => {
  it("associates Input labels, help and errors", () => {
    const { rerender } = render(
      <Input label="Invoice number" helpText="Use the CRM number" />,
    );
    const input = screen.getByLabelText("Invoice number");
    expect(input).toHaveAccessibleDescription("Use the CRM number");

    rerender(<Input label="Invoice number" error="Invoice number is required" />);
    expect(input).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByRole("alert")).toHaveTextContent("Invoice number is required");
  });

  it("associates Select errors and labels", () => {
    render(
      <Select
        label="Status"
        error="Choose a status"
        options={[{ label: "Pending", value: "Pending" }]}
      />,
    );
    expect(screen.getByLabelText("Status")).toHaveAccessibleDescription(
      "Choose a status",
    );
  });

  it("defaults Button to a non-submitting type", () => {
    render(<Button>Open</Button>);
    expect(screen.getByRole("button", { name: "Open" })).toHaveAttribute(
      "type",
      "button",
    );
  });

  it("exposes keyboard-aware Radix tab semantics", async () => {
    const onChange = vi.fn();
    render(
      <Tabs
        label="Invoice views"
        activeTab="pending"
        onChange={onChange}
        tabs={[
          { id: "pending", label: "Pending", content: <p>Pending invoices</p> },
          { id: "paid", label: "Paid", content: <p>Paid invoices</p> },
        ]}
      />,
    );
    const pending = screen.getByRole("tab", { name: "Pending" });
    const paid = screen.getByRole("tab", { name: "Paid" });
    expect(pending).toHaveAttribute("aria-selected", "true");
    await act(async () => {
      pending.focus();
      fireEvent.keyDown(pending, { key: "ArrowRight" });
    });
    await waitFor(() => expect(paid).toHaveFocus());
  });
});
