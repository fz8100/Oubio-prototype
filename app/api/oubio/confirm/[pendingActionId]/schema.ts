import { z } from "zod";

export const confirmRequestSchema = z
  .object({
    pendingActionId: z.string().min(1),
    acknowledged: z.literal(true),
  })
  .strict();

export type ConfirmRequest = z.infer<typeof confirmRequestSchema>;

export const confirmResponseSchema = z
  .object({
    pendingActionId: z.string().min(1),
    status: z.enum(["CANCELLED", "EXPIRED"]).optional(),
  })
  .strict();
