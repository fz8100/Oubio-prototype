import { NextResponse } from "next/server";
import { ok, toHttpError } from "@/lib/errors";
import { countActionLogs } from "@/lib/queries/history";

export async function GET() {
  try {
    const count = await countActionLogs();
    return NextResponse.json(ok({ count }));
  } catch (error) {
    const err = toHttpError(error);
    return NextResponse.json(err.body, { status: err.status });
  }
}
