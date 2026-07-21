import { NextResponse } from "next/server";
import { getDataSource } from "@/lib/data-source";
import { ok, toHttpError } from "@/lib/errors";
import { countActionLogs } from "@/lib/queries/history";

export async function GET() {
  try {
    const ds = getDataSource();
    const count = await countActionLogs(ds);
    return NextResponse.json(ok({ count }));
  } catch (error) {
    const err = toHttpError(error);
    return NextResponse.json(err.body, { status: err.status });
  }
}
