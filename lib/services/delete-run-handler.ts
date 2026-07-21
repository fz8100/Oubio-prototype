import type { DataSource } from "@/lib/data-source";
import type { CanvasDocument } from "@/lib/canvas/schema";
import { getInvoiceByNumber } from "@/lib/queries/invoices";
import { prepareDeleteInvoice } from "@/lib/services/delete-invoice";
import { composeDeleteConfirmation, composeErrorSurface } from "@/lib/canvas/composers";
import type { DeleteInvoicePlan } from "@/lib/planner/schema";

export async function handleDeleteInvoiceRun(
  ds: DataSource,
  plan: DeleteInvoicePlan,
): Promise<CanvasDocument> {
  try {
    const invoice = await getInvoiceByNumber(ds, plan.arguments.invoiceNumber);
    if (!invoice) {
      return composeErrorSurface(
        `Invoice ${plan.arguments.invoiceNumber} was not found.`,
        false,
      );
    }

    const prepared = await prepareDeleteInvoice(ds, {
      command: plan.humanReadable,
      invoice,
    });

    return composeDeleteConfirmation({
      pendingActionId: prepared.pendingActionId,
      expiresAt: prepared.expiresAt,
      payload: prepared.payload,
    });
  } catch (error) {
    if (error instanceof Error) {
      return composeErrorSurface(error.message, false);
    }
    throw error;
  }
}
