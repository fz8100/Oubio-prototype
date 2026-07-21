import { NextResponse } from "next/server";
import { getDataSource } from "@/lib/data-source";
import { withSession } from "@/lib/session/with-session";
import { ok, toHttpError } from "@/lib/errors";
import { countActionLogs } from "@/lib/queries/history";

export const GET = withSession(async () => {
  try {
    const ds = getDataSource();
    const count = await countActionLogs(ds);
    return NextResponse.json(ok({ count }));
  } catch (error) {
    const err = toHttpError(error);
    return NextResponse.json(err.body, { status: err.status });
  }
});
