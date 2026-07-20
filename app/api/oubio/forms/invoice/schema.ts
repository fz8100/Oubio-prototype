import { z } from "zod";
import { canvasDocumentSchema } from "@/lib/canvas/schema";

export const invoiceFormDataSchema = z
  .object({
    document: canvasDocumentSchema,
    actionLogId: z.string().min(1),
    invoiceId: z.string().min(1),
    invoiceNumber: z.string().min(1),
  })
  .strict();

export type InvoiceFormData = z.infer<typeof invoiceFormDataSchema>;
