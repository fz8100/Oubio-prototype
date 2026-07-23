import { z } from "zod";
import { canvasBlockSchema } from "./blocks";
import type { CanvasBlock, CanvasBlockType } from "./blocks";

export { canvasBlockSchema, CANVAS_BLOCK_TYPES } from "./blocks";
export type { CanvasBlock, CanvasBlockType } from "./blocks";

const canvasStatusEnum = z.enum([
  "READY",
  "AWAITING_INPUT",
  "AWAITING_CONFIRMATION",
  "SUCCESS",
  "REVIEW_REQUIRED",
  "ERROR",
]);

export const canvasDocumentSchema = z
  .object({
    id: z.string().min(1),
    requestLabel: z.string().min(1),
    title: z.string().min(1),
    subtitle: z.string().optional(),
    status: canvasStatusEnum,
    blocks: z.array(canvasBlockSchema).min(1),
    generatedAt: z.string().datetime({ offset: true }),
  })
  .strict();

export type CanvasDocument = z.infer<typeof canvasDocumentSchema>;
export type CanvasStatus = z.infer<typeof canvasStatusEnum>;

export function getCanvasBlockType(block: CanvasBlock): CanvasBlockType {
  switch (block.type) {
    case "metric_grid":
    case "data_table":
    case "chart":
    case "form":
    case "change_receipt":
    case "delete_confirmation":
    case "manual_review":
    case "undo_receipt":
    case "delete_receipt":
    case "empty_state":
    case "unsupported":
    case "error":
    case "text":
      return block.type;
    default:
      return assertNever(block);
  }
}

function assertNever(value: never): never {
  throw new Error(`Unhandled Canvas block: ${JSON.stringify(value)}`);
}
