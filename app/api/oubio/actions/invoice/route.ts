import { NextRequest, NextResponse } from "next/server";
import { AppError, ok, toHttpError } from "@/lib/errors";
import {
  InvoiceAmbiguousNumberError,
  InvoiceNoChangeError,
  InvoiceNotFoundError,
  InvoiceUpdateConflictError,
  updateInvoiceWithLog,
} from "@/lib/services/invoice-update";
import { composeInvoiceUpdateReceiptSurface } from "@/lib/canvas/composers";
import { formatDate, getAppNow } from "@/lib/dates";
import { invoiceUpdateRequestSchema } from "./schema";

export async function POST(request: NextRequest) {
  try {
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      const err = toHttpError(
        new AppError("VALIDATION_ERROR", "Invalid invoice update payload"),
      );
      return NextResponse.json(err.body, { status: err.status });
    }

    const parsed = invoiceUpdateRequestSchema.safeParse(body);
    if (!parsed.success) {
      const err = toHttpError(
        new AppError("VALIDATION_ERROR", "Invalid invoice update payload"),
      );
      return NextResponse.json(err.body, { status: err.status });
    }

    const { command, invoiceNumber, changes } = parsed.data;

    let result;
    try {
      result = await updateInvoiceWithLog({
        command,
        invoiceNumber,
        changes,
      });
    } catch (error) {
      if (error instanceof InvoiceNotFoundError) {
        const err = toHttpError(
          new AppError("NOT_FOUND", `Invoice ${invoiceNumber} not found`),
        );
        return NextResponse.json(err.body, { status: err.status });
      }
      if (error instanceof InvoiceAmbiguousNumberError) {
        const err = toHttpError(
          new AppError("AMBIGUOUS", `Invoice number ${invoiceNumber} is ambiguous`),
        );
        return NextResponse.json(err.body, { status: err.status });
      }
      if (error instanceof InvoiceUpdateConflictError) {
        const err = toHttpError(
          new AppError("CONFLICT", "The invoice changed before the action completed"),
        );
        return NextResponse.json(err.body, { status: err.status });
      }
      if (error instanceof InvoiceNoChangeError) {
        const err = toHttpError(
          new AppError("VALIDATION_ERROR", "Provide at least one change to apply"),
        );
        return NextResponse.json(err.body, { status: err.status });
      }
      throw error;
    }

    const document = composeInvoiceUpdateReceiptSurface({
      invoice: {
        id: result.invoice.id,
        invoiceNumber: result.invoice.invoiceNumber,
        accountId: result.invoice.accountId,
        accountName: result.invoice.accountName,
        amountCents: result.invoice.amountCents,
        status: result.invoice.status,
        issuedAt: result.invoice.issuedAt.toISOString(),
        dueAt: result.invoice.dueAt.toISOString(),
        description: result.invoice.description,
        version: result.invoice.version,
      },
      before: result.before,
      actionLogId: result.actionLogId,
      command,
      noChange: result.noChange,
      issuedAtDisplay: formatDate(result.invoice.issuedAt),
      dueAtDisplay: formatDate(result.invoice.dueAt),
      executedAt: getAppNow().toISOString(),
    });

    return NextResponse.json(
      ok({
        document,
        actionLogId: result.actionLogId,
        invoiceId: result.invoice.id,
        invoiceNumber: result.invoice.invoiceNumber,
        noChange: result.noChange,
      }),
    );
  } catch (error) {
    const err = toHttpError(error);
    return NextResponse.json(err.body, { status: err.status });
  }
}
