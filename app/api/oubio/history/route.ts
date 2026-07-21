import { NextRequest, NextResponse } from "next/server";
import { getDataSource } from "@/lib/data-source";
import { withSession } from "@/lib/session/with-session";
import { AppError, ok, toHttpError } from "@/lib/errors";
import { countActionLogs, listActionLogs } from "@/lib/queries/history";
import { historyFilterEnum, toHistoryItemDto } from "./schema";

export const GET = withSession(async (request: NextRequest) => {
  try {
    const { searchParams } = new URL(request.url);
    const rawFilter = searchParams.get("filter") ?? "all";
    const parsed = historyFilterEnum.safeParse(rawFilter);
    if (!parsed.success) {
      const err = toHttpError(new AppError("VALIDATION_ERROR", "Unknown history filter"));
      return NextResponse.json(err.body, { status: err.status });
    }

    const ds = getDataSource();
    const entries = await listActionLogs(ds, { filter: parsed.data });
    const count = await countActionLogs(ds);
    return NextResponse.json(
      ok({
        items: entries.map(toHistoryItemDto),
        count,
      }),
    );
  } catch (error) {
    const err = toHttpError(error);
    return NextResponse.json(err.body, { status: err.status });
  }
});
