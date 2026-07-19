import { NextRequest, NextResponse } from "next/server";
import { listAccounts, accountFilterSchema } from "@/lib/queries/accounts";
import { ok, toHttpError, validationError } from "@/lib/errors";

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const rawFilter: Record<string, string> = {};
    const status = searchParams.get("status");
    const search = searchParams.get("search");
    const sortBy = searchParams.get("sortBy");
    if (status) rawFilter.status = status;
    if (search) rawFilter.search = search;
    if (sortBy) rawFilter.sortBy = sortBy;

    const parsed = accountFilterSchema.safeParse(rawFilter);
    if (!parsed.success) {
      const err = toHttpError(validationError("Invalid account filter parameters"));
      return NextResponse.json(err.body, { status: err.status });
    }

    const accounts = await listAccounts(parsed.data);
    return NextResponse.json(ok(accounts));
  } catch (error) {
    const err = toHttpError(error);
    return NextResponse.json(err.body, { status: err.status });
  }
}
