import { NextRequest, NextResponse } from "next/server";
import { AppError, ok, toHttpError } from "@/lib/errors";
import { getActionLogById, type ActionLogListEntry } from "@/lib/queries/history";
import {
  composeInvoiceCreateReceiptSurface,
  composeInvoiceUpdateReceiptSurface,
  composeManualReview,
  composeDeleteReceipt,
} from "@/lib/canvas/composers";
import { formatDate } from "@/lib/dates";
import { parseRouteId } from "@/lib/http/request-validation";
import type { BlockedUndoData } from "@/lib/services/invoice-undo";
import { prisma } from "@/lib/db";
import { centsDisplay } from "@/lib/services/invoice-undo";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ actionLogId: string }> },
) {
  try {
    const actionLogId = parseRouteId((await params).actionLogId);
    const entry = await getActionLogById(actionLogId);
    if (!entry) {
      const err = toHttpError(new AppError("NOT_FOUND", "Action not found"));
      return NextResponse.json(err.body, { status: err.status });
    }
    const document = await rebuildSurface(entry);
    return NextResponse.json(ok({ document, actionLogId: entry.id }));
  } catch (error) {
    const err = toHttpError(error);
    return NextResponse.json(err.body, { status: err.status });
  }
}

async function rebuildSurface(entry: ActionLogListEntry) {
  if (entry.status === "REVERT_BLOCKED") {
    const blockedData = await buildBlockedUndoData(entry);
    return composeManualReview(blockedData);
  }
  if (entry.isDelete) {
    const before = entry.before;
    return composeDeleteReceipt({
      actionLogId: entry.id,
      entityLabel: entry.entityLabel,
      summaryFields: [
        { label: "Invoice #", value: entry.entityLabel },
        {
          label: "Account",
          value: (before as { accountName?: string })?.accountName ?? entry.entityLabel,
        },
        {
          label: "Amount",
          value: before ? centsDisplay(before.amountCents) : "—",
        },
        { label: "Status", value: before?.status ?? "—" },
        { label: "Due", value: before?.dueAt ?? "—" },
      ],
      undoAvailable: entry.undoAvailable,
      deletedAt: entry.createdAt,
    });
  }
  if (entry.isCreate && entry.after) {
    return composeInvoiceCreateReceiptSurface({
      invoice: {
        id: entry.targetId,
        invoiceNumber: entry.after.invoiceNumber,
        accountId: entry.targetId,
        accountName: entry.entityLabel,
        amountCents: entry.after.amountCents,
        status: entry.after.status,
        issuedAt: `${entry.after.issuedAt}T00:00:00.000Z`,
        dueAt: `${entry.after.dueAt}T00:00:00.000Z`,
        description: entry.after.description,
        version: entry.after.version,
      },
      actionLogId: entry.id,
      issuedAtDisplay: formatDate(parseDateValue(entry.after.issuedAt)),
      dueAtDisplay: formatDate(parseDateValue(entry.after.dueAt)),
      createdAt: entry.createdAt,
    });
  }
  if (entry.after) {
    return composeInvoiceUpdateReceiptSurface({
      invoice: {
        id: entry.targetId,
        invoiceNumber: entry.entityLabel,
        accountId: "",
        accountName: entry.entityLabel,
        amountCents: entry.after.amountCents,
        status: entry.after.status,
        issuedAt: `${entry.after.issuedAt}T00:00:00.000Z`,
        dueAt: `${entry.after.dueAt}T00:00:00.000Z`,
        description: entry.after.description,
        version: entry.after.version,
      },
      before: entry.before ?? entry.after,
      actionLogId: entry.id,
      command: entry.command,
      noChange: entry.before?.status === entry.after.status,
      issuedAtDisplay: formatDate(parseDateValue(entry.after.issuedAt)),
      dueAtDisplay: formatDate(parseDateValue(entry.after.dueAt)),
      executedAt: entry.createdAt,
    });
  }
  throw new AppError("INTERNAL_ERROR", "Action snapshot is missing required fields");
}

function parseDateValue(value: string): Date {
  if (!value) return new Date(0);
  const parsed = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(parsed.getTime())) return new Date(0);
  return parsed;
}

function serializeDateOnly(date: Date): string {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  const day = String(date.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

async function buildBlockedUndoData(entry: ActionLogListEntry): Promise<BlockedUndoData> {
  const current = await prisma.invoice.findUnique({
    where: { id: entry.targetId },
  });
  if (!current) {
    throw new AppError("NOT_FOUND", "Invoice no longer exists");
  }

  const currentDueAt = serializeDateOnly(current.dueAt);

  const beforeOubio: BlockedUndoData["comparison"]["beforeOubio"] = [
    { label: "Invoice #", value: entry.entityLabel },
    { label: "Status", value: entry.before?.status ?? "—" },
    {
      label: "Amount",
      value: entry.before ? centsDisplay(entry.before.amountCents) : "—",
    },
    { label: "Due date", value: entry.before?.dueAt ?? "—" },
    { label: "Description", value: entry.before?.description ?? "—" },
  ];

  const afterOubio: BlockedUndoData["comparison"]["afterOubio"] = [
    { label: "Invoice #", value: entry.entityLabel },
    { label: "Status", value: entry.after?.status ?? "—" },
    {
      label: "Amount",
      value: entry.after ? centsDisplay(entry.after.amountCents) : "—",
    },
    { label: "Due date", value: entry.after?.dueAt ?? "—" },
    { label: "Description", value: entry.after?.description ?? "—" },
  ];

  const currentRecord: BlockedUndoData["comparison"]["currentRecord"] = [
    { label: "Invoice #", value: current.invoiceNumber },
    { label: "Status", value: current.status },
    { label: "Amount", value: centsDisplay(current.amountCents) },
    { label: "Due date", value: currentDueAt },
    { label: "Description", value: current.description },
  ];

  const changedAfterAction: BlockedUndoData["changedAfterAction"] = [];
  if (entry.after) {
    if (entry.after.status !== current.status) {
      changedAfterAction.push({
        field: "Status",
        oubioValue: entry.after.status,
        currentValue: current.status,
      });
    }
    if (entry.after.amountCents !== current.amountCents) {
      changedAfterAction.push({
        field: "Amount",
        oubioValue: centsDisplay(entry.after.amountCents),
        currentValue: centsDisplay(current.amountCents),
      });
    }
    if (entry.after.dueAt !== currentDueAt) {
      changedAfterAction.push({
        field: "Due date",
        oubioValue: entry.after.dueAt,
        currentValue: currentDueAt,
      });
    }
    if (entry.after.description !== current.description) {
      changedAfterAction.push({
        field: "Description",
        oubioValue: entry.after.description,
        currentValue: current.description,
      });
    }
  }

  return {
    actionLogId: entry.id,
    entityType: "Invoice",
    entityLabel: entry.entityLabel,
    actionTimestamp: entry.createdAt,
    expectedVersion: entry.versionAtExecution ?? 0,
    currentVersion: current.version,
    comparison: { beforeOubio, afterOubio, currentRecord },
    changedAfterAction,
  };
}
