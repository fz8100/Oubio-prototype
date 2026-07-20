import { z } from "zod";
import { canvasDocumentSchema } from "@/lib/canvas/schema";

export const undoResultSchema = z
  .object({
    actionLogId: z.string().min(1),
    entityId: z.string().min(1),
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

export const blockedUndoSchema = z
  .object({
    actionLogId: z.string().min(1),
    entityType: z.literal("Invoice"),
    entityLabel: z.string().min(1),
    actionTimestamp: z.string().datetime({ offset: true }),
    expectedVersion: z.number().int().nonnegative(),
    currentVersion: z.number().int().positive(),
    comparison: z
      .object({
        beforeOubio: z.array(
          z.object({ label: z.string().min(1), value: z.string() }).strict(),
        ),
        afterOubio: z.array(
          z.object({ label: z.string().min(1), value: z.string() }).strict(),
        ),
        currentRecord: z.array(
          z.object({ label: z.string().min(1), value: z.string() }).strict(),
        ),
      })
      .strict(),
    changedAfterAction: z.array(
      z
        .object({
          field: z.string().min(1),
          oubioValue: z.string(),
          currentValue: z.string(),
        })
        .strict(),
    ),
  })
  .strict();

export type BlockedUndoDto = z.infer<typeof blockedUndoSchema>;

export const undoResponseDataSchema = z
  .object({
    document: canvasDocumentSchema,
    undoResult: undoResultSchema.optional(),
    blockedUndo: blockedUndoSchema.optional(),
  })
  .strict();

export type UndoResponseData = z.infer<typeof undoResponseDataSchema>;
