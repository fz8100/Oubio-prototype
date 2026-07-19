import { NextResponse } from "next/server";
import { getDashboardData } from "@/lib/queries/dashboard";
import { ok, toHttpError } from "@/lib/errors";

export async function GET() {
  try {
    const data = await getDashboardData();
    return NextResponse.json(ok(data));
  } catch (error) {
    const err = toHttpError(error);
    return NextResponse.json(err.body, { status: err.status });
  }
}
