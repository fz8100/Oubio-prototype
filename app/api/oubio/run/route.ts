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
  composeBatchUpdateNotSupportedSurface,
  composeCapabilitiesSurface,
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
import { detectBulkWriteIntent } from "@/lib/services/bulk-write-intent";
import { detectHelpIntent } from "@/lib/services/help-intent";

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
    if (detectHelpIntent(normalized)) {
      return NextResponse.json(ok(composeCapabilitiesSurface()));
    }
    if (detectBulkWriteIntent(normalized)) {
      return NextResponse.json(
        ok(
          composeErrorSurface(
            "Bulk writes across multiple records aren't supported yet. Please update or delete one invoice at a time.",
            false,
          ),
        ),
      );
    }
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

    // The agentic tool-use loop is the PRIMARY path for open-ended reads:
    // generic invoice listings (any phrasing, account or cross-entity filters,
    // compositions) and anything the single-shot planner couldn't classify.
    // It composes read-only primitives so cross-entity constraints are always
    // honored — unlike the single-op router, which drops them. Writes and the
    // specialized read surfaces (pending summary, comparison, inspect) keep
    // their structured handling below.
    const routeToAgent =
      plan.intent === "UNKNOWN" ||
      (plan.intent === "QUERY_INVOICES" && plan.presentationKey === "invoice_list") ||
      (plan.intent === "QUERY_INVOICES" &&
        plan.presentationKey === "invoice_status_summary" &&
        !!plan.arguments.accountName);

    if (routeToAgent) {
      const composed = await runComposePlanner(normalized, ds);
      if (composed) {
        return NextResponse.json(ok(safeCanvasDoc(composed)));
      }
      // The loop couldn't answer. An unclassifiable request has no structured
      // fallback — show unsupported. A recognized invoice listing or summary
      // falls through to the structured surface below as a safety net.
      if (plan.intent === "UNKNOWN") {
        return NextResponse.json(ok(composeUnsupportedSurface(normalized)));
      }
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
      // Safety-net fallback for when the agentic loop can't answer a recognized
      // invoice listing. Honors accountName (previously dropped) so an account
      // filter is respected here too.
      const minCents = plan.arguments.minimumAmountCents;
      const invoices = await listInvoices(ds, {
        status: plan.arguments.status,
        minimumAmountCents: minCents,
        accountName: plan.arguments.accountName,
      });
      const filters: Array<{ key: string; label: string }> = [];
      if (plan.arguments.status) {
        filters.push({ key: "status", label: plan.arguments.status });
      }
      if (plan.arguments.accountName) {
        filters.push({ key: "account", label: plan.arguments.accountName });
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
      const invoiceNumbers = [
        ...new Set(normalized.match(/INV-\d{4}-\d+/gi) ?? []),
      ].sort();
      if (invoiceNumbers.length > 1) {
        doc = composeBatchUpdateNotSupportedSurface(invoiceNumbers);
        return NextResponse.json(ok(safeCanvasDoc(doc)));
      }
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
