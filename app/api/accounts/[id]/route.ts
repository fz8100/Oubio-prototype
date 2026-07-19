import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getAccountById } from "@/lib/queries/accounts";
import { ok, toHttpError, notFound, validationError } from "@/lib/errors";
import { z } from "zod";

const updateSchema = z.object({
  name: z.string().min(1, "Account name is required"),
  industry: z.string().min(1, "Industry is required"),
  ownerName: z.string().min(1, "Owner is required"),
  status: z.enum(["Lead", "Active", "At Risk", "Churned"]),
  plan: z.enum(["Starter", "Growth", "Scale"]),
  mrrCents: z.number().int().min(0),
  contactName: z.string().min(1, "Contact name is required"),
  contactEmail: z.string().email("Invalid email"),
  expectedVersion: z.number().int().positive(),
});

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    const account = await getAccountById(id);
    if (!account) {
      const err = toHttpError(notFound("Account"));
      return NextResponse.json(err.body, { status: err.status });
    }
    return NextResponse.json(ok(account));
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
      const err = toHttpError(validationError("Invalid account update parameters"));
      return NextResponse.json(err.body, { status: err.status });
    }

    const { expectedVersion, ...data } = parsed.data;

    const result = await prisma.account.updateMany({
      where: { id, version: expectedVersion },
      data: { ...data, version: expectedVersion + 1 },
    });

    if (result.count !== 1) {
      return NextResponse.json(
        {
          ok: false as const,
          error: {
            code: "CONFLICT",
            message:
              "This record was changed by another action. Please refresh and try again.",
            recovery: "Refresh the page and re-apply your changes.",
          },
        },
        { status: 409 },
      );
    }

    const updated = await prisma.account.findUnique({ where: { id } });
    return NextResponse.json(ok(updated));
  } catch (error) {
    const err = toHttpError(error);
    return NextResponse.json(err.body, { status: err.status });
  }
}
