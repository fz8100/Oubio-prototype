import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { dateOnlySchema } from "@/lib/date-only";
import { AppError, ok, toHttpError, validationError } from "@/lib/errors";
import { getDataSource } from "@/lib/data-source";
import { withSession } from "@/lib/session/with-session";
import { getInvoiceById } from "@/lib/queries/invoices";
import {
  createInvoiceWithLog,
  InvoiceNumberCollisionError,
} from "@/lib/services/invoice-create";
import { parseCents } from "@/lib/money";
import { composeInvoiceCreateReceiptSurface } from "@/lib/canvas/composers";
import { formatDate } from "@/lib/dates";

const invoiceFormBodySource = z
  .object({
    accountId: z.string().trim().min(1),
    description: z.string().trim().min(1).max(500),
    amount: z.string().trim().min(1),
    amountCents: z.number().int().safe().positive().optional(),
    status: z.enum(["Draft", "Pending", "Overdue", "Paid"]),
    issuedAt: dateOnlySchema,
    dueAt: dateOnlySchema,
  })
  .strict();

const invoiceFormBodySchema = invoiceFormBodySource
  .transform((value, ctx) => {
    if (value.amountCents !== undefined) {
      return { ...value, amountCents: value.amountCents };
    }
    const cents = parseCents(value.amount);
    if (cents === null || cents <= 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["amount"],
        message: "Enter a positive dollar amount, for example 8,500.",
      });
      return z.NEVER;
    }
    return { ...value, amountCents: cents };
  })
  .refine((value) => value.dueAt >= value.issuedAt, {
    message: "The due date must be on or after the issue date",
    path: ["dueAt"],
  });

export const POST = withSession(async (request: NextRequest) => {
  const ds = getDataSource();
  try {
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      const err = toHttpError(validationError("Invalid invoice form submission"));
      return NextResponse.json(err.body, { status: err.status });
    }

    const parsed = invoiceFormBodySchema.safeParse(body);
    if (!parsed.success) {
      const err = toHttpError(validationError("Invalid invoice form submission"));
      return NextResponse.json(err.body, { status: err.status });
    }

    const data = parsed.data;

    const account = await ds.accounts.getById(data.accountId);
    if (!account) {
      const err = toHttpError(validationError("Selected account does not exist"));
      return NextResponse.json(err.body, { status: err.status });
    }

    let result;
    try {
      result = await createInvoiceWithLog(ds, {
        command: "Create an invoice from the Oubio form",
        accountId: data.accountId,
        amountCents: data.amountCents,
        status: data.status,
        issuedAt: data.issuedAt,
        dueAt: data.dueAt,
        description: data.description,
      });
    } catch (error) {
      if (error instanceof InvoiceNumberCollisionError) {
        const err = toHttpError(
          new AppError(
            "INVOICE_NUMBER_COLLISION",
            "Could not allocate a unique invoice number",
            "Retry the submission.",
          ),
        );
        return NextResponse.json(err.body, { status: err.status });
      }
      throw error;
    }

    const full = await getInvoiceById(ds, result.invoice.id);
    if (!full) {
      const err = toHttpError(
        new AppError("INTERNAL_ERROR", "Created invoice could not be read back"),
      );
      return NextResponse.json(err.body, { status: err.status });
    }

    const document = composeInvoiceCreateReceiptSurface({
      invoice: {
        id: full.id,
        invoiceNumber: full.invoiceNumber,
        accountId: full.accountId,
        accountName: account.name,
        amountCents: full.amountCents,
        status: full.status,
        issuedAt: full.issuedAt.toISOString(),
        dueAt: full.dueAt.toISOString(),
        description: full.description,
        version: full.version,
      },
      actionLogId: result.actionLogId,
      issuedAtDisplay: formatDate(full.issuedAt),
      dueAtDisplay: formatDate(full.dueAt),
      createdAt: result.invoice.createdAt,
    });

    return NextResponse.json(
      ok({
        document,
        actionLogId: result.actionLogId,
        invoiceId: full.id,
        invoiceNumber: full.invoiceNumber,
      }),
    );
  } catch (error) {
    const err = toHttpError(error);
    return NextResponse.json(err.body, { status: err.status });
  }
});
