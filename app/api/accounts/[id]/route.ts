import { NextRequest, NextResponse } from "next/server";
import { withSession } from "@/lib/session/with-session";
import { getDataSource } from "@/lib/data-source";
import { getAccountById } from "@/lib/queries/accounts";
import { ok, toHttpError, notFound, validationError } from "@/lib/errors";
import { z } from "zod";
import { parseRouteId } from "@/lib/http/request-validation";
import {
  ConditionalCheckFailedException,
  TransactionCanceledException,
} from "@aws-sdk/client-dynamodb";
import { isConditionalCheckFailed } from "@/lib/dynamo/errors";

const updateSchema = z
  .object({
    name: z.string().trim().min(1, "Account name is required"),
    industry: z.string().trim().min(1, "Industry is required"),
    ownerName: z.string().trim().min(1, "Owner is required"),
    status: z.enum(["Lead", "Active", "At Risk", "Churned"]),
    plan: z.enum(["Starter", "Growth", "Scale"]),
    mrrCents: z.number().int().safe().min(0),
    contactName: z.string().trim().min(1, "Contact name is required"),
    contactEmail: z.string().trim().email("Invalid email"),
    expectedVersion: z.number().int().safe().positive(),
  })
  .strict();

export const GET = withSession(
  async (_request: NextRequest, { params }: { params: Promise<{ id: string }> }) => {
    try {
      const ds = getDataSource();
      const id = parseRouteId((await params).id);
      const account = await getAccountById(ds, id);
      if (!account) {
        const err = toHttpError(notFound("Account"));
        return NextResponse.json(err.body, { status: err.status });
      }
      return NextResponse.json(ok(account));
    } catch (error) {
      const err = toHttpError(error);
      return NextResponse.json(err.body, { status: err.status });
    }
  },
);

export const PATCH = withSession(
  async (request: NextRequest, { params }: { params: Promise<{ id: string }> }) => {
    try {
      const id = parseRouteId((await params).id);
      const body = await request.json();
      const parsed = updateSchema.safeParse(body);

      if (!parsed.success) {
        const err = toHttpError(validationError("Invalid account update parameters"));
        return NextResponse.json(err.body, { status: err.status });
      }

      const ds = getDataSource();
      const { expectedVersion, ...data } = parsed.data;

      try {
        await ds.accounts.updateById(id, expectedVersion, data);
      } catch (error) {
        if (isAccountConflict(error)) {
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
        throw error;
      }

      const updated = await getAccountById(ds, id);
      if (!updated) {
        const err = toHttpError(notFound("Account"));
        return NextResponse.json(err.body, { status: err.status });
      }
      return NextResponse.json(ok(updated));
    } catch (error) {
      const err = toHttpError(error);
      return NextResponse.json(err.body, { status: err.status });
    }
  },
);

function isAccountConflict(error: unknown): boolean {
  if (error instanceof ConditionalCheckFailedException) return true;
  if (error instanceof TransactionCanceledException) {
    const reasons = error.CancellationReasons ?? [];
    return reasons.some((reason) => reason.Code === "ConditionalCheckFailed");
  }
  return isConditionalCheckFailed(error);
}
