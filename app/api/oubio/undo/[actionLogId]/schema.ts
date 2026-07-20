import { z } from "zod";
import { canvasDocumentSchema } from "@/lib/canvas/schema";

export const undoResultSchema = z
  .object({
    actionLogId: z.string().min(1),
    entityType: z.literal("Invoice"),
    entityLabel: z.string().min(1),
    operation: z.enum(["UPDATE", "CREATE"]),
    restoredFields: z.array(
      z
        .object({
          label: z.string().min(1),
          from: z.string(),
          restoredTo: z.string(),
        })
        .strict(),
    ),
    restoredVersion: z.number().int().nonnegative(),
    restoredAt: z.string().datetime({ offset: true }),
  })
  .strict();

export type UndoResultDto = z.infer<typeof undoResultSchema>;

export const undoResponseDataSchema = z
  .object({
    document: canvasDocumentSchema,
    undoResult: undoResultSchema,
  })
  .strict();

export type UndoResponseData = z.infer<typeof undoResponseDataSchema>;
