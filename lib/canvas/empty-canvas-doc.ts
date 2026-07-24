import type { CanvasDocument } from "@/lib/canvas/schema";
import { t } from "@/locales";
import { DEFAULT_DEMO_NOW } from "@/lib/config/demo";

export const EMPTY_CANVAS_DOC: CanvasDocument = {
  id: "empty",
  requestLabel: t("workspace.initialRequestLabel"),
  title: t("workspace.pageTitle"),
  subtitle: t("workspace.pageSubtitle"),
  status: "READY",
  blocks: [
    {
      type: "empty_state",
      id: "empty-start",
      title: t("workspace.emptyTitle"),
      description: t("workspace.emptyDescription"),
      tasks: [
        {
          label: t("workspace.taskReviewPending"),
          description: t("workspace.taskReviewPendingDesc"),
          icon: "table",
          command: "How many invoices are pending?",
        },
        {
          label: t("workspace.taskCompare"),
          description: t("workspace.taskCompareDesc"),
          icon: "chart",
          command: "Compare paid and overdue invoices this month.",
        },
        {
          label: t("workspace.taskCreate"),
          description: t("workspace.taskCreateDesc"),
          icon: "form",
          command: "Create a new invoice",
        },
        {
          label: t("workspace.taskUpdate"),
          description: t("workspace.taskUpdateDesc"),
          icon: "action",
          command: "Mark an invoice as paid",
        },
        {
          label: t("workspace.taskDelete"),
          description: t("workspace.taskDeleteDesc"),
          icon: "action",
          command: "Delete an invoice",
        },
      ],
    },
  ],
  generatedAt: DEFAULT_DEMO_NOW,
};
