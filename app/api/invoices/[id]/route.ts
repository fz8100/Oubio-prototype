import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getInvoiceById } from "@/lib/queries/invoices";
import { ok, toHttpError, notFound, validationError } from "@/lib/errors";
import { z } from "zod";

const updateSchema = z.object({
  accountId: z.string().min(1),
  description: z.string().min(1).max(500),
  amountCents: z.number().int().positive(),
  status: z.enum(["Draft", "Pending", "Overdue", "Paid"]),
  issuedAt: z.string().min(1),
  dueAt: z.string().min(1),
  expectedVersion: z.number().int().positive(),
});

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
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
    const { id } = await params;
    const body = await request.json();
    const parsed = updateSchema.safeParse(body);

    if (!parsed.success) {
      const err = toHttpError(validationError("Invalid invoice update parameters"));
      return NextResponse.json(err.body, { status: err.status });
    }

    const { expectedVersion, issuedAt, dueAt, ...data } = parsed.data;

    const result = await prisma.invoice.updateMany({
      where: { id, version: expectedVersion },
      data: {
        ...data,
        issuedAt: new Date(issuedAt),
        dueAt: new Date(dueAt),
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

    const updated = await prisma.invoice.findUnique({
      where: { id },
      include: { account: { select: { name: true } } },
    });
    return NextResponse.json(ok(updated));
  } catch (error) {
    const err = toHttpError(error);
    return NextResponse.json(err.body, { status: err.status });
  }
}
