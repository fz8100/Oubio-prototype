import { NextRequest, NextResponse } from "next/server";
import { withSession } from "@/lib/session/with-session";
import { getDataSource } from "@/lib/data-source";
import { listAccounts, accountFilterSchema } from "@/lib/queries/accounts";
import { ok, toHttpError, validationError } from "@/lib/errors";
import { parseSearchParams } from "@/lib/http/request-validation";

export const GET = withSession(async (request: NextRequest) => {
  try {
    const { searchParams } = new URL(request.url);
    const rawFilter = parseSearchParams(searchParams);

    const parsed = accountFilterSchema.safeParse(rawFilter);
    if (!parsed.success) {
      const err = toHttpError(validationError("Invalid account filter parameters"));
      return NextResponse.json(err.body, { status: err.status });
    }

    const ds = getDataSource();
    const accounts = await listAccounts(ds, parsed.data);
    return NextResponse.json(ok(accounts));
  } catch (error) {
    const err = toHttpError(error);
    return NextResponse.json(err.body, { status: err.status });
  }
});
