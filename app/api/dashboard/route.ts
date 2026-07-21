import { NextResponse } from "next/server";
import { withSession } from "@/lib/session/with-session";
import { getDataSource } from "@/lib/data-source";
import { getDashboardData } from "@/lib/queries/dashboard";
import { ok, toHttpError } from "@/lib/errors";

export const GET = withSession(async () => {
  try {
    const ds = getDataSource();
    const data = await getDashboardData(ds);
    return NextResponse.json(ok(data));
  } catch (error) {
    const err = toHttpError(error);
    return NextResponse.json(err.body, { status: err.status });
  }
});
