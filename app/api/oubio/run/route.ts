import { NextRequest, NextResponse } from "next/server";
import { planRequest } from "@/lib/services/planner";
import { plannerResultSchema } from "@/lib/planner/schema";
import { canvasDocumentSchema } from "@/lib/canvas/schema";
import { getDashboardMetrics } from "@/lib/queries/dashboard";
import { listInvoices } from "@/lib/queries/invoices";
import { listAccounts } from "@/lib/queries/accounts";
import {
  composePendingInvoiceSurface,
  composeFilteredInvoiceSurface,
  composeInvoiceComparisonSurface,
  composeInvoiceCreateFormSurface,
  composeInvoiceUpdateReceiptSurface,
  composeUnsupportedSurface,
  composeErrorSurface,
} from "@/lib/canvas/composers";
import { ok, toHttpError } from "@/lib/errors";
import { planRequestSchema } from "@/lib/planner/request";
import { PlannerInputError } from "@/lib/demo-parser";
import { prisma } from "@/lib/db";
import {
  InvoiceAmbiguousNumberError,
  InvoiceNoChangeError,
  InvoiceNotFoundError,
  InvoiceUpdateConflictError,
  hasInvoiceChanges,
  updateInvoiceWithLog,
} from "@/lib/services/invoice-update";
import { formatDate, getAppNow } from "@/lib/dates";

export async function POST(request: NextRequest) {
  try {
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      body = null;
    }
    const parsed = planRequestSchema.safeParse(body);

    if (!parsed.success) {
      const doc = composeErrorSurface(
        "Invalid request format. Please enter a valid request.",
        false,
      );
      return NextResponse.json(ok(doc));
    }

    const normalized = parsed.data.request;
    let plannerResult;
    try {
      plannerResult = await planRequest(normalized);
    } catch (error) {
      if (error instanceof PlannerInputError) {
        return NextResponse.json(ok(composeErrorSurface(error.message, false)));
      }
      throw error;
    }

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
      const metrics = await getDashboardMetrics();
      const invoices = await listInvoices({ status: "Pending" });
      doc = composePendingInvoiceSurface(metrics, invoices);
    } else if (
      plan.intent === "QUERY_INVOICES" &&
      plan.presentationKey === "invoice_list"
    ) {
      const minCents = plan.arguments.minimumAmountCents;
      const invoices = await listInvoices({
        status: plan.arguments.status ?? "Overdue",
        minimumAmountCents: minCents,
      });
      const filters: Array<{ key: string; label: string }> = [
        { key: "status", label: plan.arguments.status ?? "Overdue" },
      ];
      if (minCents !== undefined) {
        filters.push({
          key: "amount",
          label: `Amount > $${(minCents / 100).toLocaleString("en-US")}`,
        });
      }
      doc = composeFilteredInvoiceSurface(invoices, filters);
    } else if (plan.intent === "COMPARE_INVOICES") {
      const metrics = await getDashboardMetrics();
      doc = composeInvoiceComparisonSurface(
        metrics.julyPaidCount,
        metrics.julyPaidAmountCents,
        metrics.julyOverdueCount,
        metrics.julyOverdueAmountCents,
        metrics.julyTotalAmountCents,
      );
    } else if (
      plan.intent === "CREATE_INVOICE_FORM" &&
      plan.presentationKey === "invoice_create_form"
    ) {
      const accounts = await listAccounts({});
      const requestedName = plan.arguments.accountName?.trim();
      const matched = requestedName
        ? (accounts.find(
            (account) => account.name.toLowerCase() === requestedName.toLowerCase(),
          ) ?? null)
        : null;
      const prefill = {
        ...(matched ? { accountId: matched.id } : {}),
        ...(requestedName ? { accountName: requestedName } : {}),
        ...(plan.arguments.amountCents
          ? { amountCents: plan.arguments.amountCents }
          : {}),
        ...(plan.arguments.dueAt ? { dueAt: plan.arguments.dueAt } : {}),
        ...(plan.arguments.description
          ? { description: plan.arguments.description }
          : {}),
      };
      doc = composeInvoiceCreateFormSurface({
        accounts: accounts.map((a) => ({ id: a.id, name: a.name })),
        prefill,
        matchedAccount: matched,
      });
    } else if (
      plan.intent === "UPDATE_INVOICE" &&
      plan.presentationKey === "invoice_action_receipt"
    ) {
      if (!hasInvoiceChanges(plan.arguments.changes)) {
        doc = composeErrorSurface("Provide at least one change to apply.", false);
        const docValidated = canvasDocumentSchema.safeParse(doc);
        return NextResponse.json(ok(docValidated.success ? docValidated.data : doc));
      }
      try {
        const result = await updateInvoiceWithLog({
          command: plan.humanReadable,
          invoiceNumber: plan.arguments.invoiceNumber,
          changes: plan.arguments.changes,
        });
        const current = await prisma.invoice.findUnique({
          where: { id: result.invoice.id },
          include: { account: { select: { id: true, name: true } } },
        });
        doc = composeInvoiceUpdateReceiptSurface({
          invoice: {
            id: result.invoice.id,
            invoiceNumber: result.invoice.invoiceNumber,
            accountId: result.invoice.accountId,
            accountName: current?.account.name ?? result.invoice.accountName,
            amountCents: result.invoice.amountCents,
            status: result.invoice.status,
            issuedAt: result.invoice.issuedAt.toISOString(),
            dueAt: result.invoice.dueAt.toISOString(),
            description: result.invoice.description,
            version: result.invoice.version,
          },
          before: result.before,
          actionLogId: result.actionLogId,
          command: plan.humanReadable,
          noChange: result.noChange,
          issuedAtDisplay: formatDate(result.invoice.issuedAt),
          dueAtDisplay: formatDate(result.invoice.dueAt),
          executedAt: getAppNow().toISOString(),
        });
      } catch (error) {
        if (error instanceof InvoiceNotFoundError) {
          doc = composeErrorSurface(
            `Invoice ${error.invoiceNumber} was not found.`,
            false,
          );
        } else if (error instanceof InvoiceAmbiguousNumberError) {
          doc = composeErrorSurface(
            `Invoice number ${error.invoiceNumber} is ambiguous.`,
            false,
          );
        } else if (error instanceof InvoiceUpdateConflictError) {
          doc = composeErrorSurface(
            "The invoice changed before the action completed.",
            false,
          );
        } else if (error instanceof InvoiceNoChangeError) {
          doc = composeErrorSurface(
            "The invoice already matches the requested change.",
            false,
          );
        } else {
          throw error;
        }
      }
    } else {
      doc = composeUnsupportedSurface(normalized);
    }

    const docValidated = canvasDocumentSchema.safeParse(doc);
    if (!docValidated.success) {
      doc = composeErrorSurface("Internal composition error. Please try again.", true);
    }

    return NextResponse.json(ok(doc));
  } catch (error) {
    const err = toHttpError(error);
    return NextResponse.json(err.body, { status: err.status });
  }
}
