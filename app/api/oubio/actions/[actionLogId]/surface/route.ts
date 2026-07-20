import { NextRequest, NextResponse } from "next/server";
import { AppError, ok, toHttpError } from "@/lib/errors";
import { getActionLogById, type ActionLogListEntry } from "@/lib/queries/history";
import {
  composeInvoiceCreateReceiptSurface,
  composeInvoiceUpdateReceiptSurface,
} from "@/lib/canvas/composers";
import { formatDate } from "@/lib/dates";
import { parseRouteId } from "@/lib/http/request-validation";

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
    const document = rebuildSurface(entry);
    return NextResponse.json(ok({ document, actionLogId: entry.id }));
  } catch (error) {
    const err = toHttpError(error);
    return NextResponse.json(err.body, { status: err.status });
  }
}

function rebuildSurface(entry: ActionLogListEntry) {
  if (entry.isCreate && entry.after) {
    return composeInvoiceCreateReceiptSurface({
      invoice: {
        id: entry.targetId,
        invoiceNumber: entry.after.invoiceNumber,
        accountId: entry.after.issuedAt, // unused; the create form uses real current row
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
