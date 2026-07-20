import { t } from "@/locales";
import { formatCents, formatCentsCompact } from "@/lib/money";
import { formatDate, formatDateShort, getAppNow } from "@/lib/dates";
import type {
  ActionLogActionType,
  ActionLogListEntry,
  ActionLogStatus,
} from "@/lib/queries/history";

export type HistoryFilter = "all" | "executed" | "reverted" | "review";

export interface HistoryDisplayItem {
  id: string;
  actionType: ActionLogActionType;
  icon: "update" | "create" | "delete";
  title: string;
  entityLabel: string;
  diffSummary: string;
  statusLabel: string;
  statusVariant: "positive" | "warning" | "danger" | "neutral";
  createdAtLabel: string;
  createdAtSortKey: string;
  undoAvailable: boolean;
  undoDisabledReason: string | null;
  canViewInCanvas: boolean;
  canUndoNow: boolean;
  accountLabel: string;
  command: string;
  targetId: string;
  versionAtExecution: number | null;
  shortId: string;
  tabFilter: HistoryFilter;
  detail: HistoryDetail;
}

export interface HistoryDetail {
  statusLabel: string;
  statusVariant: "positive" | "warning" | "danger" | "neutral";
  commandLabel: string;
  timestampLabel: string;
  actionIdLabel: string;
  actionTypeLabel: string;
  entityLabel: string;
  versionLabel: string;
  undoStatusLabel: string;
  affectedFields: Array<{ label: string; before: string; after: string }>;
  context: Array<{ label: string; value: string }>;
}

export interface HistoryCounts {
  all: number;
  executed: number;
  undone: number;
  review: number;
}

export function filterToTabKey(status: ActionLogStatus): HistoryFilter {
  if (status === "EXECUTED") return "executed";
  if (status === "REVERTED") return "reverted";
  if (status === "REVERT_BLOCKED") return "review";
  return "all";
}

export function buildCounts(entries: ActionLogListEntry[]): HistoryCounts {
  const counts: HistoryCounts = { all: 0, executed: 0, undone: 0, review: 0 };
  for (const entry of entries) {
    counts.all += 1;
    if (entry.status === "EXECUTED") counts.executed += 1;
    if (entry.status === "REVERTED") counts.undone += 1;
    if (entry.status === "REVERT_BLOCKED") counts.review += 1;
  }
  return counts;
}

export function toDisplayItem(entry: ActionLogListEntry): HistoryDisplayItem {
  const now = getAppNow().getTime();
  const createdAtMs = new Date(entry.createdAt).getTime();
  const createdAtLabel = formatRelative(now - createdAtMs);
  const status = describeStatus(entry);
  const icon = entry.isCreate ? "create" : entry.isDelete ? "delete" : "update";
  const title = describeTitle(entry);
  const diffSummary = describeDiff(entry);
  const detail = buildDetail(entry, createdAtLabel);
  return {
    id: entry.id,
    actionType: entry.actionType,
    icon,
    title,
    entityLabel: entry.entityLabel,
    diffSummary,
    statusLabel: status.label,
    statusVariant: status.variant,
    createdAtLabel,
    createdAtSortKey: entry.createdAt,
    undoAvailable: entry.undoAvailable,
    undoDisabledReason: status.undoDisabledReason,
    canViewInCanvas: true,
    canUndoNow: entry.status === "EXECUTED" && entry.undoAvailable,
    accountLabel: entry.after?.invoiceNumber ? "" : "",
    command: entry.command,
    targetId: entry.targetId,
    versionAtExecution: entry.versionAtExecution,
    shortId: shortenId(entry.id),
    tabFilter: filterToTabKey(entry.status),
    detail,
  };
}

function describeStatus(entry: ActionLogListEntry): {
  label: string;
  variant: "positive" | "warning" | "danger" | "neutral";
  undoDisabledReason: string | null;
} {
  if (entry.status === "EXECUTED") {
    if (entry.undoAvailable) {
      return {
        label: t("history.executed"),
        variant: "positive",
        undoDisabledReason: null,
      };
    }
    return {
      label: t("history.executed"),
      variant: "neutral",
      undoDisabledReason: t("history.undoUnavailableExplanation"),
    };
  }
  if (entry.status === "REVERTED") {
    return {
      label: t("history.reverted"),
      variant: "neutral",
      undoDisabledReason: t("history.undoUnavailableExplanation"),
    };
  }
  if (entry.status === "REVERT_BLOCKED") {
    return {
      label: t("history.revertBlocked"),
      variant: "warning",
      undoDisabledReason: t("history.undoUnavailableExplanation"),
    };
  }
  return {
    label: t("history.failed"),
    variant: "danger",
    undoDisabledReason: t("history.undoUnavailableExplanation"),
  };
}

function describeTitle(entry: ActionLogListEntry): string {
  if (entry.status === "REVERT_BLOCKED") {
    return t("history.actionUndoBlocked", { entity: entry.entityLabel });
  }
  if (entry.isCreate) {
    return t("history.actionCreateInvoice", { entity: entry.entityLabel });
  }
  if (entry.isDelete) {
    return t("history.actionDeleteInvoice", { entity: entry.entityLabel });
  }
  const nextStatus = entry.after?.status ?? entry.before?.status ?? "";
  return t("history.actionUpdateStatus", {
    entity: entry.entityLabel,
    status: nextStatus,
  });
}

function describeDiff(entry: ActionLogListEntry): string {
  if (entry.status === "REVERT_BLOCKED") {
    return t("history.explanationRecordChanged");
  }
  if (entry.isCreate && entry.after) {
    return t("history.diffCreated", { status: entry.after.status });
  }
  if (entry.isDelete) {
    return t("history.diffDeleted", { entity: entry.entityLabel });
  }
  if (entry.before && entry.after && entry.before.status !== entry.after.status) {
    return t("history.diffStatus", {
      from: entry.before.status,
      to: entry.after.status,
    });
  }
  if (entry.before && entry.after) {
    return formatCentsCompact(entry.after.amountCents);
  }
  return entry.entityLabel;
}

function buildDetail(entry: ActionLogListEntry, createdAtLabel: string): HistoryDetail {
  const status = describeStatus(entry);
  const affectedFields: HistoryDetail["affectedFields"] = [];
  if (entry.before && entry.after) {
    if (entry.before.status !== entry.after.status) {
      affectedFields.push({
        label: t("canvas.updateReceiptFieldStatusBefore"),
        before: entry.before.status,
        after: entry.after.status,
      });
    }
    if (entry.before.amountCents !== entry.after.amountCents) {
      affectedFields.push({
        label: t("canvas.updateReceiptFieldAmountBefore"),
        before: formatCents(entry.before.amountCents),
        after: formatCents(entry.after.amountCents),
      });
    }
    if (entry.before.description !== entry.after.description) {
      affectedFields.push({
        label: t("canvas.updateReceiptFieldDescriptionBefore"),
        before: entry.before.description,
        after: entry.after.description,
      });
    }
    if (entry.before.dueAt !== entry.after.dueAt) {
      affectedFields.push({
        label: t("canvas.updateReceiptFieldDueBefore"),
        before: formatDate(parseDateOnlySafe(entry.before.dueAt)),
        after: formatDate(parseDateOnlySafe(entry.after.dueAt)),
      });
    }
  }

  const context: HistoryDetail["context"] = [];
  const after = entry.after;
  if (after) {
    context.push({
      label: t("canvas.updateInvoiceContextLabel"),
      value: t("canvas.updateInvoiceContextValue", {
        issuedAt: formatDateShort(parseDateOnlySafe(after.issuedAt)),
        dueAt: formatDateShort(parseDateOnlySafe(after.dueAt)),
      }),
    });
    context.push({
      label: t("canvas.amount"),
      value: formatCents(after.amountCents),
    });
  }

  const actionTypeLabel =
    entry.actionType === "CREATE_INVOICE"
      ? t("history.typeCreate")
      : entry.actionType === "DELETE_INVOICE"
        ? t("history.typeDelete")
        : t("history.typeUpdate");

  return {
    statusLabel: status.label,
    statusVariant: status.variant,
    commandLabel: entry.command,
    timestampLabel: createdAtLabel,
    actionIdLabel: shortenId(entry.id),
    actionTypeLabel,
    entityLabel: entry.entityLabel,
    versionLabel:
      entry.versionAtExecution !== null
        ? `${t("common.version")} ${entry.versionAtExecution}`
        : "—",
    undoStatusLabel: status.undoDisabledReason ?? t("history.undoAvailable"),
    affectedFields,
    context,
  };
}

function parseDateOnlySafe(value: string): Date {
  if (!value) return new Date(0);
  const parsed = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(parsed.getTime())) return new Date(0);
  return parsed;
}

export function shortenId(id: string): string {
  if (id.length <= 10) return id;
  return `${id.slice(0, 6)}…${id.slice(-4)}`;
}

export function formatRelative(deltaMs: number): string {
  if (deltaMs < 45_000) return t("history.justNow");
  const minutes = Math.floor(deltaMs / 60_000);
  if (minutes < 60) return t("history.minutesAgo", { count: minutes });
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return t("history.hoursAgo", { count: hours });
  const days = Math.floor(hours / 24);
  return t("history.daysAgo", { count: days });
}

export function describeFilterLabel(filter: HistoryFilter): string {
  if (filter === "executed") return t("history.filterExecutedLabel");
  if (filter === "reverted") return t("history.filterUndoneLabel");
  if (filter === "review") return t("history.filterReviewLabel");
  return t("history.filterAllLabel");
}

export function describeItemAriaLabel(item: HistoryDisplayItem): string {
  return t("history.itemLabel", { title: item.title, entity: item.entityLabel });
}
