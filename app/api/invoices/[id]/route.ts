import { NextRequest, NextResponse } from "next/server";
import { accounts, invoices as invoicesRepo } from "@/lib/dynamo";
import { getInvoiceById } from "@/lib/queries/invoices";
import { ok, toHttpError, notFound, validationError } from "@/lib/errors";
import { z } from "zod";
import { dateOnlySchema } from "@/lib/date-only";
import { utcMidnightFromDateOnly } from "@/lib/dates";
import { parseRouteId } from "@/lib/http/request-validation";
import {
  ConditionalCheckFailedException,
  TransactionCanceledException,
} from "@aws-sdk/client-dynamodb";
import { isConditionalCheckFailed } from "@/lib/dynamo/errors";

const updateSchema = z
  .object({
    accountId: z.string().trim().min(1),
    description: z.string().trim().min(1).max(500),
    amountCents: z.number().int().safe().positive(),
    status: z.enum(["Draft", "Pending", "Overdue", "Paid"]),
    issuedAt: dateOnlySchema,
    dueAt: dateOnlySchema,
    expectedVersion: z.number().int().safe().positive(),
  })
  .strict()
  .refine((d) => d.dueAt >= d.issuedAt, {
    message: "Due date must be on or after issue date",
    path: ["dueAt"],
  });

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const id = parseRouteId((await params).id);
    const invoice = await getInvoiceById(id);
    if (!invoice) {
      const err = toHttpError(notFound("Invoice"));
      return NextResponse.json(err.body, { status: err.status });
    }
    return NextResponse.json(ok(invoice));
  } catch (error) {
    const err = toHttpError(error);
    return NextResponse.json(err.body, { status: err.status });
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const id = parseRouteId((await params).id);

    const body = await request.json();
    const parsed = updateSchema.safeParse(body);

    if (!parsed.success) {
      const err = toHttpError(validationError("Invalid invoice update parameters"));
      return NextResponse.json(err.body, { status: err.status });
    }

    const { expectedVersion, issuedAt, dueAt, ...data } = parsed.data;

    const account = await accounts.getById(data.accountId);
    if (!account) {
      return NextResponse.json(
        {
          ok: false as const,
          error: {
            code: "VALIDATION_ERROR",
            message: "Selected account does not exist.",
            recovery: "Select a valid account.",
          },
        },
        { status: 400 },
      );
    }

    try {
      await invoicesRepo.updateById(id, expectedVersion, {
        accountId: data.accountId,
        description: data.description,
        amountCents: data.amountCents,
        status: data.status,
        issuedAt: utcMidnightFromDateOnly(issuedAt).toISOString(),
        dueAt: utcMidnightFromDateOnly(dueAt).toISOString(),
      });
    } catch (error) {
      if (isInvoiceUpdateConflict(error)) {
        return NextResponse.json(
          {
            ok: false as const,
            error: {
              code: "CONFLICT",
              message:
                "This invoice was changed by another action. Please refresh and try again.",
              recovery: "Refresh the page and re-apply your changes.",
            },
          },
          { status: 409 },
        );
      }
      throw error;
    }

    const updated = await getInvoiceById(id);
    if (!updated) {
      const err = toHttpError(notFound("Invoice"));
      return NextResponse.json(err.body, { status: err.status });
    }
    return NextResponse.json(ok(updated));
  } catch (error) {
    const err = toHttpError(error);
    return NextResponse.json(err.body, { status: err.status });
  }
}

function isInvoiceUpdateConflict(error: unknown): boolean {
  if (error instanceof ConditionalCheckFailedException) return true;
  if (error instanceof TransactionCanceledException) {
    const reasons = error.CancellationReasons ?? [];
    return reasons.some((reason) => reason.Code === "ConditionalCheckFailed");
  }
  return isConditionalCheckFailed(error);
}
