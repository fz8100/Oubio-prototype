import { z } from "zod";
import { canvasDocumentSchema } from "@/lib/canvas/schema";
import { dateOnlySchema } from "@/lib/date-only";

export const invoiceStatusEnum = z.enum(["Draft", "Pending", "Overdue", "Paid"]);

export const invoiceUpdateRequestSchema = z
  .object({
    command: z.string().min(1).max(2000),
    invoiceNumber: z.string().trim().min(1).max(64),
    changes: z
      .object({
        status: invoiceStatusEnum.optional(),
        amountCents: z.number().int().safe().positive().optional(),
        dueAt: dateOnlySchema.optional(),
        description: z.string().trim().min(1).max(500).optional(),
      })
      .strict()
      .refine(
        (changes) =>
          changes.status !== undefined ||
          changes.amountCents !== undefined ||
          changes.dueAt !== undefined ||
          changes.description !== undefined,
        "At least one change is required",
      ),
  })
  .strict();

export type InvoiceUpdateRequest = z.infer<typeof invoiceUpdateRequestSchema>;

export const invoiceUpdateDataSchema = z
  .object({
    document: canvasDocumentSchema,
    actionLogId: z.string().min(1),
    invoiceId: z.string().min(1),
    invoiceNumber: z.string().min(1),
    noChange: z.boolean(),
  })
  .strict();

export type InvoiceUpdateData = z.infer<typeof invoiceUpdateDataSchema>;
