import { NextRequest, NextResponse } from "next/server";
import { AppError, ok, toHttpError } from "@/lib/errors";
import { countActionLogs, listActionLogs } from "@/lib/queries/history";
import { historyFilterEnum, toHistoryItemDto } from "./schema";

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const rawFilter = searchParams.get("filter") ?? "all";
    const parsed = historyFilterEnum.safeParse(rawFilter);
    if (!parsed.success) {
      const err = toHttpError(new AppError("VALIDATION_ERROR", "Unknown history filter"));
      return NextResponse.json(err.body, { status: err.status });
    }

    const entries = await listActionLogs({ filter: parsed.data });
    const count = await countActionLogs();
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
}
