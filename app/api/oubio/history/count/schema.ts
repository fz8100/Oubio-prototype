import { z } from "zod";

export const historyCountDataSchema = z
  .object({ count: z.number().int().nonnegative() })
  .strict();

export type HistoryCountData = z.infer<typeof historyCountDataSchema>;
