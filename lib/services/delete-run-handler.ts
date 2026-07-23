import type { DataSource } from "@/lib/data-source";
import type { CanvasDocument } from "@/lib/canvas/schema";
import { getInvoiceByNumber } from "@/lib/queries/invoices";
import { prepareDeleteInvoice } from "@/lib/services/delete-invoice";
import { composeDeleteConfirmation, composeErrorSurface, composeRecordNotFoundSurface } from "@/lib/canvas/composers";

export interface DeleteInvoiceRunInput {
  invoiceNumber: string;
  humanReadable: string;
}

export async function handleDeleteInvoiceRun(
  ds: DataSource,
  input: DeleteInvoiceRunInput,
): Promise<CanvasDocument> {
  try {
    const invoice = await getInvoiceByNumber(ds, input.invoiceNumber);
    if (!invoice) {
      return composeRecordNotFoundSurface(input.invoiceNumber);
    }

    const prepared = await prepareDeleteInvoice(ds, {
      command: input.humanReadable,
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
