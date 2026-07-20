import { z } from "zod";
import { canvasDocumentSchema } from "@/lib/canvas/schema";

export const actionSurfaceDataSchema = z
  .object({
    document: canvasDocumentSchema,
    actionLogId: z.string().min(1),
  })
  .strict();

export type ActionSurfaceData = z.infer<typeof actionSurfaceDataSchema>;
