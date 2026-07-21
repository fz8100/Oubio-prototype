import { NextRequest, NextResponse } from "next/server";
import { ok, toHttpError, validationError } from "@/lib/errors";
import { withSession } from "@/lib/session/with-session";
import { plannerResultSchema } from "@/lib/planner/schema";
import { planRequestSchema } from "@/lib/planner/request";
import { planRequest } from "@/lib/services/planner";
import { PlannerInputError } from "@/lib/demo-parser";

export const POST = withSession(async (request: NextRequest) => {
  try {
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      body = null;
    }
    const parsed = planRequestSchema.safeParse(body);
    if (!parsed.success) {
      const error = toHttpError(validationError("Invalid planning request"));
      return NextResponse.json(error.body, { status: error.status });
    }

    const result = plannerResultSchema.parse(await planRequest(parsed.data.request));
    return NextResponse.json(ok(result));
  } catch (error) {
    if (error instanceof PlannerInputError) {
      const validation = toHttpError(validationError(error.message));
      return NextResponse.json(validation.body, { status: validation.status });
    }
    const httpError = toHttpError(error);
    return NextResponse.json(httpError.body, { status: httpError.status });
  }
});
