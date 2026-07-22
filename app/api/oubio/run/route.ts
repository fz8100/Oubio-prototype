import { NextRequest, NextResponse } from "next/server";
import { withSession } from "@/lib/session/with-session";
import { planRequest } from "@/lib/services/planner";
import { plannerResultSchema } from "@/lib/planner/schema";
import { canvasDocumentSchema } from "@/lib/canvas/schema";
import { getDashboardMetrics } from "@/lib/queries/dashboard";
import { listInvoices, getInvoiceByNumber } from "@/lib/queries/invoices";
import { listAccounts } from "@/lib/queries/accounts";
import {
  composePendingInvoiceSurface,
  composeFilteredInvoiceSurface,
  composeInvoiceComparisonSurface,
  composeInvoiceCreateFormSurface,
  composeInvoiceUpdateReceiptSurface,
  composeUnsupportedSurface,
  composeErrorSurface,
  composeInvalidAmountDateSurface,
  composeMalformedPlannerSurface,
  composeConflictSurface,
  composeRecordNotFoundSurface,
  composeDatabaseFailureSurface,
  composeInvoiceDetailSurface,
  composeAccountSummarySurface,
} from "@/lib/canvas/composers";
import { ok } from "@/lib/errors";
import { planRequestSchema } from "@/lib/planner/request";
import { PlannerInputError } from "@/lib/demo-parser";
import { getDataSource } from "@/lib/data-source";
import {
  InvoiceNoChangeError,
  InvoiceNotFoundError,
  InvoiceUpdateConflictError,
  hasInvoiceChanges,
  updateInvoiceWithLog,
} from "@/lib/services/invoice-update";
import { formatDate, getAppNow } from "@/lib/dates";
import { handleDeleteInvoiceRun } from "@/lib/services/delete-run-handler";
import { handleUndoRun } from "@/lib/services/undo-run-handler";
import { runComposePlanner } from "@/lib/services/compose";

function safeCanvasDoc(doc: unknown): unknown {
  const validated = canvasDocumentSchema.safeParse(doc);
  if (!validated.success) {
    return composeErrorSurface("Internal composition error. Please try again.", true);
  }
  return validated.data;
}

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
      return NextResponse.json(
        ok(composeInvalidAmountDateSurface("Please enter a valid request.")),
      );
    }

    const normalized = parsed.data.request;
    let plannerResult;
    try {
      plannerResult = await planRequest(normalized);
    } catch (error) {
      if (error instanceof PlannerInputError) {
        return NextResponse.json(ok(composeInvalidAmountDateSurface(error.message)));
      }
      return NextResponse.json(ok(composeDatabaseFailureSurface()));
    }

    const validated = plannerResultSchema.safeParse(plannerResult);
    if (!validated.success) {
      return NextResponse.json(ok(composeMalformedPlannerSurface()));
    }

    const plan = validated.data;

    let doc;
    const ds = getDataSource();

    if (plan.intent === "UNKNOWN") {
      // The single-shot planner couldn't map this to one operation. Try the
      // compositional read planner, which chains read-only primitives to
      // answer requests that span multiple capabilities. Falls back to the
      // unsupported surface when it can't (e.g. the request needs a write).
      const composed = await runComposePlanner(normalized, ds);
      return NextResponse.json(
        ok(safeCanvasDoc(composed ?? composeUnsupportedSurface(normalized))),
      );
    }

    if (
      plan.intent === "QUERY_INVOICES" &&
      plan.presentationKey === "invoice_status_summary"
    ) {
      const metrics = await getDashboardMetrics(ds);
      const invoices = await listInvoices(ds, { status: "Pending" });
      doc = composePendingInvoiceSurface(metrics, invoices);
    } else if (
      plan.intent === "QUERY_INVOICES" &&
      plan.presentationKey === "invoice_list"
    ) {
      const minCents = plan.arguments.minimumAmountCents;
      const invoices = await listInvoices(ds, {
        status: plan.arguments.status,
        minimumAmountCents: minCents,
      });
      const filters: Array<{ key: string; label: string }> = [];
      if (plan.arguments.status) {
        filters.push({ key: "status", label: plan.arguments.status });
      }
      if (minCents !== undefined) {
        filters.push({
          key: "amount",
          label: `Amount > $${(minCents / 100).toLocaleString("en-US")}`,
        });
      }
      doc = composeFilteredInvoiceSurface(invoices, filters);
    } else if (plan.intent === "COMPARE_INVOICES") {
      const metrics = await getDashboardMetrics(ds);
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
      const accounts = await listAccounts(ds, {});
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
        return NextResponse.json(ok(safeCanvasDoc(doc)));
      }
      try {
        const result = await updateInvoiceWithLog(ds, {
          command: plan.humanReadable,
          invoiceNumber: plan.arguments.invoiceNumber,
          changes: plan.arguments.changes,
        });
        const current = await ds.invoices.getById(result.invoice.id);
        const account = current ? await ds.accounts.getById(current.accountId) : null;
        doc = composeInvoiceUpdateReceiptSurface({
          invoice: {
            id: result.invoice.id,
            invoiceNumber: result.invoice.invoiceNumber,
            accountId: result.invoice.accountId,
            accountName: account?.name ?? result.invoice.accountName,
            amountCents: result.invoice.amountCents,
            status: result.invoice.status,
            issuedAt: result.invoice.issuedAt,
            dueAt: result.invoice.dueAt,
            description: result.invoice.description,
            version: result.invoice.version,
          },
          before: result.before,
          actionLogId: result.actionLogId,
          noChange: result.noChange,
          issuedAtDisplay: formatDate(new Date(result.invoice.issuedAt)),
          dueAtDisplay: formatDate(new Date(result.invoice.dueAt)),
          executedAt: getAppNow().toISOString(),
        });
      } catch (error: unknown) {
        if (error instanceof InvoiceNotFoundError) {
          doc = composeRecordNotFoundSurface(error.invoiceNumber);
        } else if (error instanceof InvoiceUpdateConflictError) {
          doc = composeConflictSurface(`INV-${plan.arguments.invoiceNumber}`);
        } else if (error instanceof InvoiceNoChangeError) {
          doc = composeErrorSurface(
            "The invoice already matches the requested change.",
            false,
          );
        } else {
          doc = composeDatabaseFailureSurface();
        }
      }
    } else if (
      plan.intent === "DELETE_INVOICE" &&
      plan.presentationKey === "invoice_delete_confirmation"
    ) {
      doc = await handleDeleteInvoiceRun(ds, plan);
    } else if (plan.intent === "UNDO" && plan.operation === "undo_last") {
      doc = await handleUndoRun(ds, plan);
    } else if (plan.intent === "INSPECT") {
      if (plan.arguments.entityType === "invoice") {
        const invoice = await getInvoiceByNumber(ds, plan.arguments.entityRef);
        if (!invoice) {
          doc = composeRecordNotFoundSurface(plan.arguments.entityRef);
        } else {
          doc = composeInvoiceDetailSurface(invoice);
        }
      } else if (plan.arguments.entityType === "account") {
        const accounts = await listAccounts(ds, { search: plan.arguments.entityRef });
        const account = accounts[0] ?? null;
        if (!account) {
          doc = composeRecordNotFoundSurface(plan.arguments.entityRef);
        } else {
          const relatedInvoices = await listInvoices(ds, {
            accountName: account.name,
          });
          doc = composeAccountSummarySurface(account, relatedInvoices);
        }
      } else {
        doc = composeUnsupportedSurface(normalized);
      }
    } else {
      doc = composeUnsupportedSurface(normalized);
    }

    return NextResponse.json(ok(safeCanvasDoc(doc)));
  } catch {
    return NextResponse.json(ok(composeDatabaseFailureSurface()));
  }
});
