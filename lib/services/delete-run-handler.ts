import type { CanvasDocument } from "@/lib/canvas/schema";
import { getInvoiceByNumber } from "@/lib/queries/invoices";
import { prepareDeleteInvoice } from "@/lib/services/delete-invoice";
import { composeDeleteConfirmation, composeErrorSurface } from "@/lib/canvas/composers";
import {
  InvoiceAmbiguousNumberError,
  InvoiceNotFoundError,
} from "@/lib/services/invoice-update";
import type { DeleteInvoicePlan } from "@/lib/planner/schema";

export async function handleDeleteInvoiceRun(
  plan: DeleteInvoicePlan,
): Promise<CanvasDocument> {
  try {
    const invoice = await getInvoiceByNumber(plan.arguments.invoiceNumber);
    if (!invoice) {
      return composeErrorSurface(
        `Invoice ${plan.arguments.invoiceNumber} was not found.`,
        false,
      );
    }

    const prepared = await prepareDeleteInvoice({
      command: plan.humanReadable,
      invoice,
    });

    return composeDeleteConfirmation({
      pendingActionId: prepared.pendingActionId,
      expiresAt: prepared.expiresAt,
      payload: prepared.payload,
    });
  } catch (error) {
    if (error instanceof InvoiceAmbiguousNumberError) {
      return composeErrorSurface(
        `Invoice number ${error.invoiceNumber} is ambiguous.`,
        false,
      );
    }
    if (error instanceof InvoiceNotFoundError) {
      return composeErrorSurface(`Invoice ${error.invoiceNumber} was not found.`, false);
    }
    throw error;
  }
}
