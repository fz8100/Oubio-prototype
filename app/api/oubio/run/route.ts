import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { isDemoMode } from "@/lib/env";
import { parseDemoCommand } from "@/lib/demo-parser";
import { plannerResultSchema } from "@/lib/planner/schema";
import { canvasDocumentSchema } from "@/lib/canvas/schema";
import { getDashboardMetrics } from "@/lib/queries/dashboard";
import { listInvoices } from "@/lib/queries/invoices";
import {
  composePendingInvoiceSurface,
  composeFilteredInvoiceSurface,
  composeInvoiceComparisonSurface,
  composeUnsupportedSurface,
  composeErrorSurface,
} from "@/lib/canvas/composers";
import { ok, toHttpError } from "@/lib/errors";
import type { PlannerResult } from "@/lib/planner/schema";

const requestSchema = z.object({
  request: z.string().min(1).max(2000),
});

function getPlanner(input: string): PlannerResult {
  if (isDemoMode()) {
    return parseDemoCommand(input);
  }
  // Future: LLM planner when DEMO_MODE=false
  return parseDemoCommand(input);
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = requestSchema.safeParse(body);

    if (!parsed.success) {
      const doc = composeErrorSurface("Invalid request format.", false);
      return NextResponse.json(ok(doc));
    }

    const normalized = parsed.data.request.trim().replace(/\s+/g, " ");
    const plannerResult = getPlanner(normalized);

    // Validate planner output
    const validated = plannerResultSchema.safeParse(plannerResult);
    if (!validated.success) {
      const doc = composeUnsupportedSurface(normalized);
      return NextResponse.json(ok(doc));
    }

    const plan = validated.data;

    // Handle UNKNOWN
    if (plan.intent === "UNKNOWN") {
      const doc = composeUnsupportedSurface(normalized);
      return NextResponse.json(ok(doc));
    }

    // Execute query and compose result
    let doc;

    if (
      plan.intent === "QUERY_INVOICES" &&
      plan.presentationKey === "invoice_status_summary"
    ) {
      // Scenario A: pending summary
      const metrics = await getDashboardMetrics();
      const invoices = await listInvoices({ status: "Pending" });
      doc = composePendingInvoiceSurface(metrics, invoices);
    } else if (
      plan.intent === "QUERY_INVOICES" &&
      plan.presentationKey === "invoice_list"
    ) {
      // Scenario B: filtered overdue
      const minCents = plan.arguments.minimumAmountCents ?? 0;
      const invoices = await listInvoices({
        status: "Overdue",
        minimumAmountCents: minCents,
      });
      const total = invoices.reduce((s, i) => s + i.amountCents, 0);
      doc = composeFilteredInvoiceSurface(invoices.length, total, invoices, [
        { key: "status", label: "Overdue" },
        { key: "amount", label: `Amount > $${(minCents / 100).toLocaleString()}` },
      ]);
    } else if (plan.intent === "COMPARE_INVOICES") {
      // Scenario C: comparison
      const metrics = await getDashboardMetrics();
      doc = composeInvoiceComparisonSurface(
        metrics.julyPaidCount,
        metrics.julyPaidAmountCents,
        metrics.julyOverdueCount,
        metrics.julyOverdueAmountCents,
        metrics.julyTotalAmountCents,
      );
    } else {
      doc = composeUnsupportedSurface(normalized);
    }

    // Validate the composed document
    const docValidated = canvasDocumentSchema.safeParse(doc);
    if (!docValidated.success) {
      doc = composeErrorSurface("Failed to compose response.", true);
    }

    return NextResponse.json(ok(doc));
  } catch (error) {
    const err = toHttpError(error);
    return NextResponse.json(err.body, { status: err.status });
  }
}
