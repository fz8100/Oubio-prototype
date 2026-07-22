/**
 * JSON Schema representation of PlannerResult for provider tool use.
 * Subset of the full Zod schema focused on what the model needs to produce.
 */
export const PLANNER_TOOL_SCHEMA = {
  type: "object" as const,
  properties: {
    intent: {
      type: "string",
      enum: [
        "QUERY_INVOICES",
        "COMPARE_INVOICES",
        "CREATE_INVOICE_FORM",
        "UPDATE_INVOICE",
        "DELETE_INVOICE",
        "UNDO",
        "INSPECT",
        "UNKNOWN",
      ],
      description:
        "The classified intent of the user request. Choose the closest matching " +
        "intent. Use UNKNOWN only when no other intent applies — never merely " +
        "because a filter or argument was omitted.",
    },
    operation: {
      type: "string",
      enum: [
        "list_invoices",
        "compare_invoice_statuses",
        "prepare_invoice_create",
        "update_invoice",
        "prepare_invoice_delete",
        "undo_last",
        "undo_action",
        "inspect_entity",
        "none",
      ],
      description: "The approved server operation to execute.",
    },
    arguments: {
      type: "object",
      description:
        "Structured arguments extracted from the user request. For invoices use invoiceNumber, accountName, amountCents (integer), status, dueAt (YYYY-MM-DD), version. For accounts use id, name, status, ownerName, plan, mrrCents, version. For undo use actionLogId and/or actionType.",
    },
    presentationKey: {
      type: "string",
      enum: [
        "invoice_list",
        "invoice_status_summary",
        "invoice_comparison",
        "invoice_create_form",
        "invoice_action_receipt",
        "invoice_delete_confirmation",
        "undo_result",
        "invoice_detail",
        "account_summary",
        "unsupported",
      ],
      description: "Which Canvas surface to render. Always choose a supported key.",
    },
    humanReadable: {
      type: "string",
      description: "A human-readable summary of what was understood from the request.",
    },
  },
  required: ["intent", "operation", "arguments", "presentationKey", "humanReadable"],
  additionalProperties: false,
};

/**
 * Provider-native tool name matching the PlannerResult schema.
 */
export const PLANNER_TOOL_NAME = "plan_oubio_request";
