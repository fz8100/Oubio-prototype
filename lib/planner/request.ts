import { z } from "zod";

export const planRequestSchema = z
  .object({ request: z.string() })
  .strict()
  .transform(({ request }) => ({
    request: request.trim().replace(/\s+/g, " "),
  }))
  .pipe(z.object({ request: z.string().min(1).max(2000) }).strict());

export type PlanRequest = z.infer<typeof planRequestSchema>;
