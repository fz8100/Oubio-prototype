import { z } from "zod";
import { dateOnlySchema } from "../date-only";

const invoiceStatusEnum = z.enum(["Draft", "Pending", "Overdue", "Paid"]);

const queryInvoicesSchema = z
  .object({
    intent: z.literal("QUERY_INVOICES"),
    operation: z.literal("list_invoices"),
    arguments: z
      .object({
        status: invoiceStatusEnum.optional(),
        minimumAmountCents: z.number().int().safe().positive().optional(),
        accountName: z.string().min(1).optional(),
      })
      .strict(),
    presentationKey: z.enum(["invoice_list", "invoice_status_summary"]),
    humanReadable: z.string().min(1),
  })
  .strict();

const compareInvoicesSchema = z
  .object({
    intent: z.literal("COMPARE_INVOICES"),
    operation: z.literal("compare_invoice_statuses"),
    arguments: z.object({ statuses: z.array(invoiceStatusEnum).min(1) }).strict(),
    presentationKey: z.literal("invoice_comparison"),
    humanReadable: z.string().min(1),
  })
  .strict();

const createInvoiceFormSchema = z
  .object({
    intent: z.literal("CREATE_INVOICE_FORM"),
    operation: z.literal("prepare_invoice_create"),
    arguments: z
      .object({
        accountName: z.string().min(1).optional(),
        amountCents: z.number().int().safe().positive().optional(),
        dueAt: dateOnlySchema.optional(),
        description: z.string().min(1).optional(),
      })
      .strict(),
    presentationKey: z.literal("invoice_create_form"),
    humanReadable: z.string().min(1),
  })
  .strict();

const updateInvoiceSchema = z
  .object({
    intent: z.literal("UPDATE_INVOICE"),
    operation: z.literal("update_invoice"),
    arguments: z
      .object({
        invoiceNumber: z.string().min(1),
        changes: z
          .object({
            amountCents: z.number().int().safe().positive().optional(),
            status: invoiceStatusEnum.optional(),
            dueAt: dateOnlySchema.optional(),
            description: z.string().min(1).optional(),
          })
          .strict()
          .refine(
            (changes) => Object.keys(changes).length > 0,
            "At least one change is required",
          ),
      })
      .strict(),
    presentationKey: z.literal("invoice_action_receipt"),
    humanReadable: z.string().min(1),
  })
  .strict();

const deleteInvoiceSchema = z
  .object({
    intent: z.literal("DELETE_INVOICE"),
    operation: z.literal("prepare_invoice_delete"),
    arguments: z.object({ invoiceNumber: z.string().min(1) }).strict(),
    presentationKey: z.literal("invoice_delete_confirmation"),
    humanReadable: z.string().min(1),
  })
  .strict();

const undoSchema = z
  .object({
    intent: z.literal("UNDO"),
    operation: z.enum(["undo_last", "undo_action"]),
    arguments: z
      .object({
        actionLogId: z.string().min(1).optional(),
        actionType: z
          .enum(["UPDATE_INVOICE", "CREATE_INVOICE", "DELETE_INVOICE"])
          .optional(),
      })
      .strict(),
    presentationKey: z.literal("undo_result"),
    humanReadable: z.string().min(1),
  })
  .strict();

const unknownSchema = z
  .object({
    intent: z.literal("UNKNOWN"),
    operation: z.literal("none"),
    arguments: z.object({}).strict(),
    presentationKey: z.literal("unsupported"),
    humanReadable: z.string().min(1),
  })
  .strict();

const inspectSchema = z
  .object({
    intent: z.literal("INSPECT"),
    operation: z.literal("inspect_entity"),
    arguments: z
      .object({
        entityType: z.enum(["invoice", "account"]),
        entityRef: z.string().min(1),
        presentation: z.enum(["detail", "summary", "related"]),
      })
      .strict(),
    presentationKey: z.enum(["invoice_detail", "account_summary"]),
    humanReadable: z.string().min(1),
  })
  .strict();

export const plannerResultSchema = z.discriminatedUnion("intent", [
  queryInvoicesSchema,
  compareInvoicesSchema,
  createInvoiceFormSchema,
  updateInvoiceSchema,
  deleteInvoiceSchema,
  undoSchema,
  inspectSchema,
  unknownSchema,
]);

/**
 * PlannerResult is untrusted planning output. A browser must submit only the
 * original natural-language command to `/run`; it must never submit this
 * structure as authorization to execute an operation.
 */

export type PlannerResult = z.infer<typeof plannerResultSchema>;

export type PlannerIntent = PlannerResult["intent"];

export type QueryInvoicesPlan = z.infer<typeof queryInvoicesSchema>;
export type CompareInvoicesPlan = z.infer<typeof compareInvoicesSchema>;
export type CreateInvoiceFormPlan = z.infer<typeof createInvoiceFormSchema>;
export type UpdateInvoicePlan = z.infer<typeof updateInvoiceSchema>;
export type DeleteInvoicePlan = z.infer<typeof deleteInvoiceSchema>;
export type UndoPlan = z.infer<typeof undoSchema>;
export type InspectPlan = z.infer<typeof inspectSchema>;
export type UnknownPlan = z.infer<typeof unknownSchema>;
