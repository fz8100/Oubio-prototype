import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getInvoiceById } from "@/lib/queries/invoices";
import { ok, toHttpError, notFound, validationError } from "@/lib/errors";
import { z } from "zod";
import { dateOnlySchema } from "@/lib/date-only";
import { utcMidnightFromDateOnly } from "@/lib/dates";
import { parseRouteId } from "@/lib/http/request-validation";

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

    // Verify account exists
    const account = await prisma.account.findUnique({
      where: { id: data.accountId },
    });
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

    const result = await prisma.invoice.updateMany({
      where: { id, version: expectedVersion },
      data: {
        ...data,
        issuedAt: utcMidnightFromDateOnly(issuedAt),
        dueAt: utcMidnightFromDateOnly(dueAt),
        version: expectedVersion + 1,
      },
    });

    if (result.count !== 1) {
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
