import React, { type PropsWithChildren } from "react";
import "@testing-library/jest-dom/vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { HistoryDrawer } from "@/components/workspace/HistoryDrawer";
import type { ActionLogListEntry } from "@/lib/queries/history";

vi.mock("@/components/ui/Dialog", () => ({
  Dialog: ({
    children,
    title,
    open,
  }: PropsWithChildren<{ children: React.ReactNode; title: string; open: boolean }>) => (
    <div role="dialog" aria-label={title} data-open={open ? "true" : "false"}>
      {open ? children : null}
    </div>
  ),
}));

const buildEntry = (overrides: Partial<ActionLogListEntry>): ActionLogListEntry => ({
  id: "log-1",
  actionType: "UPDATE_INVOICE",
  entityType: "Invoice",
  targetId: "inv-1",
  entityLabel: "INV-2026-1047",
  command: "Mark invoice INV-2026-1047 as paid.",
  status: "EXECUTED",
  undoAvailable: true,
  versionAtExecution: 2,
  createdAt: new Date().toISOString(),
  isUpdate: true,
  isCreate: false,
  isDelete: false,
  before: {
    invoiceNumber: "INV-2026-1047",
    status: "Pending",
    amountCents: 1080000,
    description: "July",
    issuedAt: "2026-07-01",
    dueAt: "2026-07-22",
    version: 1,
  },
  after: {
    invoiceNumber: "INV-2026-1047",
    status: "Paid",
    amountCents: 1080000,
    description: "July",
    issuedAt: "2026-07-01",
    dueAt: "2026-07-22",
    version: 2,
  },
  ...overrides,
});

describe("HistoryDrawer", () => {
  it("renders nothing while closed and shows the entries when open", () => {
    const entries = [buildEntry({})];
    const { rerender } = render(
      <HistoryDrawer
        open={false}
        onClose={vi.fn()}
        returnFocusRef={{ current: null }}
        entries={entries}
        loading={false}
        error={null}
        onRetry={vi.fn()}
        onViewInCanvas={vi.fn()}
        onUndo={vi.fn()}
        onAfterAction={vi.fn()}
      />,
    );
    expect(screen.queryByRole("dialog")).toHaveAttribute("data-open", "false");
    rerender(
      <HistoryDrawer
        open
        onClose={vi.fn()}
        returnFocusRef={{ current: null }}
        entries={entries}
        loading={false}
        error={null}
        onRetry={vi.fn()}
        onViewInCanvas={vi.fn()}
        onUndo={vi.fn()}
        onAfterAction={vi.fn()}
      />,
    );
    const dialog = screen.getByRole("dialog");
    expect(dialog).toHaveAttribute("data-open", "true");
    expect(within(dialog).getByText(/Marked INV-2026-1047 as Paid/)).toBeInTheDocument();
  });

  it("shows a loading spinner while loading", () => {
    render(
      <HistoryDrawer
        open
        onClose={vi.fn()}
        returnFocusRef={{ current: null }}
        entries={[]}
        loading
        error={null}
        onRetry={vi.fn()}
        onViewInCanvas={vi.fn()}
        onUndo={vi.fn()}
        onAfterAction={vi.fn()}
      />,
    );
    expect(screen.getByText(/Loading actions/)).toBeInTheDocument();
  });

  it("shows an error message and retry button when error is present", () => {
    const onRetry = vi.fn();
    render(
      <HistoryDrawer
        open
        onClose={vi.fn()}
        returnFocusRef={{ current: null }}
        entries={[]}
        loading={false}
        error="load failed"
        onRetry={onRetry}
        onViewInCanvas={vi.fn()}
        onUndo={vi.fn()}
        onAfterAction={vi.fn()}
      />,
    );
    expect(screen.getByText(/We could not load the history/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Try again/ }));
    expect(onRetry).toHaveBeenCalledOnce();
  });

  it("shows the empty state when no actions are recorded", () => {
    render(
      <HistoryDrawer
        open
        onClose={vi.fn()}
        returnFocusRef={{ current: null }}
        entries={[]}
        loading={false}
        error={null}
        onRetry={vi.fn()}
        onViewInCanvas={vi.fn()}
        onUndo={vi.fn()}
        onAfterAction={vi.fn()}
      />,
    );
    expect(screen.getByText(/No actions recorded yet/)).toBeInTheDocument();
  });

  it("invokes the view in canvas callback and closes", () => {
    const onViewInCanvas = vi.fn();
    const onClose = vi.fn();
    render(
      <HistoryDrawer
        open
        onClose={onClose}
        returnFocusRef={{ current: null }}
        entries={[buildEntry({})]}
        loading={false}
        error={null}
        onRetry={vi.fn()}
        onViewInCanvas={onViewInCanvas}
        onUndo={vi.fn()}
        onAfterAction={vi.fn()}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: /View in Canvas/ }));
    expect(onViewInCanvas).toHaveBeenCalledOnce();
    expect(onClose).toHaveBeenCalledOnce();
  });

  it("enables the Undo button for eligible EXECUTED actions (Sprint 10)", () => {
    render(
      <HistoryDrawer
        open
        onClose={vi.fn()}
        returnFocusRef={{ current: null }}
        entries={[buildEntry({})]}
        loading={false}
        error={null}
        onRetry={vi.fn()}
        onViewInCanvas={vi.fn()}
        onUndo={vi.fn()}
        onAfterAction={vi.fn()}
      />,
    );
    const undoButtons = screen.getAllByRole("button", { name: /Undo/ });
    expect(undoButtons.length).toBeGreaterThan(0);
    const undoButton = undoButtons[0];
    expect(undoButton).toBeEnabled();
  });

  it("disables the Undo button for executed actions without undoAvailable", () => {
    render(
      <HistoryDrawer
        open
        onClose={vi.fn()}
        returnFocusRef={{ current: null }}
        entries={[buildEntry({ undoAvailable: false })]}
        loading={false}
        error={null}
        onRetry={vi.fn()}
        onViewInCanvas={vi.fn()}
        onUndo={vi.fn()}
        onAfterAction={vi.fn()}
      />,
    );
    const undoButtons = screen.getAllByRole("button", { name: /Undo/ });
    expect(undoButtons.length).toBeGreaterThan(0);
    const undoButton = undoButtons[0];
    expect(undoButton).toBeDisabled();
  });
});
