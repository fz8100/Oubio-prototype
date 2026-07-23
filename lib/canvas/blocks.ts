import { z } from "zod";

function strictObject<Shape extends z.ZodRawShape>(shape: Shape) {
  return z.object(shape).strict();
}

// ── Metric Grid ──

const metricGridSemantic = z.enum(["neutral", "positive", "warning", "danger", "info"]);
const metricIcon = z.enum(["invoice", "clock", "dollar", "account", "trend"]);

const metricSchema = strictObject({
  label: z.string().min(1),
  value: z.string().min(1),
  supportingText: z.string().optional(),
  semantic: metricGridSemantic.optional(),
  icon: metricIcon,
});

const metricGridBlockSchema = strictObject({
  type: z.literal("metric_grid"),
  id: z.string().min(1),
  columns: z.union([z.literal(2), z.literal(3), z.literal(4)]),
  metrics: z.array(metricSchema).min(1),
});

// ── Data Table ──

const columnAlign = z.enum(["left", "right"]);
const columnFormat = z.enum(["text", "currency", "date", "status"]);

const columnSchema = strictObject({
  key: z.string().min(1),
  label: z.string().min(1),
  align: columnAlign.optional(),
  format: columnFormat.optional(),
});

const filterSchema = strictObject({ key: z.string().min(1), label: z.string().min(1) });
const footerSchema = strictObject({ label: z.string().min(1), value: z.string().min(1) });

const dataTableBlockSchema = strictObject({
  type: z.literal("data_table"),
  id: z.string().min(1),
  title: z.string().optional(),
  subtitle: z.string().optional(),
  columns: z.array(columnSchema).min(1),
  rows: z.array(z.record(z.string(), z.union([z.string(), z.number(), z.null()]))),
  emptyMessage: z.string().min(1),
  activeFilters: z.array(filterSchema).optional(),
  clearFiltersLabel: z.string().optional(),
  footer: footerSchema.optional(),
});

// ── Chart ──

const chartTypeEnum = z.enum(["donut", "bar", "line"]);
const chartSeriesSchema = strictObject({
  key: z.string().min(1),
  label: z.string().min(1),
  semantic: metricGridSemantic,
});

const chartBlockSchema = strictObject({
  type: z.literal("chart"),
  id: z.string().min(1),
  title: z.string().min(1),
  subtitle: z.string().optional(),
  chartType: chartTypeEnum,
  data: z.array(z.record(z.string(), z.union([z.string(), z.number()]))),
  categoryKey: z.string().min(1),
  series: z.array(chartSeriesSchema).min(1),
  summary: z.string().optional(),
});

// ── Form ──

const fieldTypeEnum = z.enum(["text", "currency", "date", "select", "textarea"]);
const fieldOptionSchema = strictObject({
  label: z.string().min(1),
  value: z.string().min(1),
});

const fieldSchema = strictObject({
  name: z.string().min(1),
  label: z.string().min(1),
  fieldType: fieldTypeEnum,
  required: z.boolean(),
  value: z.union([z.string(), z.number()]).optional(),
  options: z.array(fieldOptionSchema).optional(),
  helpText: z.string().optional(),
});

const formBlockSchema = strictObject({
  type: z.literal("form"),
  id: z.string().min(1),
  title: z.string().min(1),
  description: z.string().optional(),
  operation: z.literal("create_invoice"),
  fields: z.array(fieldSchema).min(1),
  submitLabel: z.string().min(1),
  secondaryLabel: z.string().optional(),
});

// ── Change Receipt ──

const changeFieldSchema = strictObject({
  label: z.string().min(1),
  before: z.string(),
  after: z.string(),
});
const metadataItemSchema = strictObject({
  label: z.string().min(1),
  value: z.string().min(1),
});

const changeReceiptBlockSchema = strictObject({
  type: z.literal("change_receipt"),
  id: z.string().min(1),
  semantic: z.literal("success"),
  operation: z.enum(["CREATE", "UPDATE"]),
  title: z.string().min(1),
  entityType: z.enum(["Invoice", "Account"]),
  entityLabel: z.string().min(1),
  fields: z.array(changeFieldSchema),
  metadata: z.array(metadataItemSchema),
  actionLogId: z.string().min(1),
  undoAvailable: z.boolean(),
  entityId: z.string().min(1).optional(),
});

// ── Delete Confirmation ──

const summaryFieldSchema = strictObject({
  label: z.string().min(1),
  value: z.string().min(1),
});

const deleteConfirmationBlockSchema = strictObject({
  type: z.literal("delete_confirmation"),
  id: z.string().min(1),
  pendingActionId: z.string().min(1),
  title: z.string().min(1),
  warning: z.string().min(1),
  entityType: z.enum(["Invoice", "Account"]),
  entityLabel: z.string().min(1),
  summaryFields: z.array(summaryFieldSchema),
  acknowledgementLabel: z.string().min(1),
  confirmLabel: z.string().min(1),
  cancelLabel: z.string().min(1),
  expiresAt: z.string().datetime({ offset: true }),
});

// ── Manual Review ──

const comparisonRowSchema = strictObject({ label: z.string().min(1), value: z.string() });
const changedFieldSchema = strictObject({
  field: z.string().min(1),
  oubioValue: z.string(),
  currentValue: z.string(),
});

const manualReviewBlockSchema = strictObject({
  type: z.literal("manual_review"),
  id: z.string().min(1),
  title: z.string().min(1),
  explanation: z.string().min(1),
  entityType: z.enum(["Invoice", "Account"]),
  entityLabel: z.string().min(1),
  actionTimestamp: z.string().datetime({ offset: true }),
  expectedVersion: z.number().int().positive(),
  currentVersion: z.number().int().positive(),
  comparison: strictObject({
    beforeOubio: z.array(comparisonRowSchema),
    afterOubio: z.array(comparisonRowSchema),
    currentRecord: z.array(comparisonRowSchema),
  }),
  changedAfterAction: z.array(changedFieldSchema),
});

// ── Undo Receipt ──

const restoredFieldSchema = strictObject({
  label: z.string().min(1),
  from: z.string(),
  restoredTo: z.string(),
});

const undoReceiptBlockSchema = strictObject({
  type: z.literal("undo_receipt"),
  id: z.string().min(1),
  title: z.string().min(1),
  entityType: z.enum(["Invoice", "Account"]),
  entityLabel: z.string().min(1),
  restoredFields: z.array(restoredFieldSchema),
  actionLogId: z.string().min(1),
  restoredVersion: z.number().int().positive(),
  restoredAt: z.string().datetime({ offset: true }),
});

// ── Delete Receipt ──

const deleteReceiptBlockSchema = strictObject({
  type: z.literal("delete_receipt"),
  id: z.string().min(1),
  title: z.string().min(1),
  entityType: z.enum(["Invoice", "Account"]),
  entityLabel: z.string().min(1),
  summaryFields: z.array(summaryFieldSchema),
  actionLogId: z.string().min(1),
  undoAvailable: z.boolean(),
  prototypeNotice: z.string().min(1),
});

// ── Empty State ──

const taskCardIcon = z.enum(["table", "chart", "form", "action"]);
const taskCardSchema = strictObject({
  label: z.string().min(1),
  description: z.string().min(1),
  icon: taskCardIcon,
  command: z.string().min(1),
});

const emptyStateBlockSchema = strictObject({
  type: z.literal("empty_state"),
  id: z.string().min(1),
  title: z.string().min(1),
  description: z.string().min(1),
  tasks: z.array(taskCardSchema).min(1),
});

// ── Unsupported ──

const unsupportedBlockSchema = strictObject({
  type: z.literal("unsupported"),
  id: z.string().min(1),
  title: z.string().min(1),
  explanation: z.string().min(1),
  examples: z.array(z.string()),
  recoveryLabel: z.string().min(1),
});

// ── Text ──

const textToneEnum = z.enum(["neutral", "positive", "warning", "danger"]);

const textBlockSchema = strictObject({
  type: z.literal("text"),
  id: z.string().min(1),
  title: z.string().optional(),
  body: z.string().min(1),
  tone: textToneEnum.optional(),
});

// ── Error ──

const errorBlockSchema = strictObject({
  type: z.literal("error"),
  id: z.string().min(1),
  code: z.string().min(1),
  title: z.string().min(1),
  explanation: z.string().min(1),
  recoveryLabel: z.string().min(1),
  retryable: z.boolean(),
});

// ── Union ──

export const canvasBlockSchema = z.discriminatedUnion("type", [
  metricGridBlockSchema,
  dataTableBlockSchema,
  chartBlockSchema,
  formBlockSchema,
  changeReceiptBlockSchema,
  deleteConfirmationBlockSchema,
  manualReviewBlockSchema,
  undoReceiptBlockSchema,
  deleteReceiptBlockSchema,
  emptyStateBlockSchema,
  unsupportedBlockSchema,
  errorBlockSchema,
  textBlockSchema,
]);

export type CanvasBlock = z.infer<typeof canvasBlockSchema>;

export const CANVAS_BLOCK_TYPES = [
  "metric_grid",
  "data_table",
  "chart",
  "form",
  "change_receipt",
  "delete_confirmation",
  "manual_review",
  "undo_receipt",
  "delete_receipt",
  "empty_state",
  "unsupported",
  "error",
  "text",
] as const;

export type CanvasBlockType = (typeof CANVAS_BLOCK_TYPES)[number];
