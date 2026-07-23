import { AGENT_TOOL_SCHEMAS } from "@/lib/agent/tool-schemas";

export const WRITE_TOOL_SCHEMAS = [
  {
    type: "function" as const,
    function: {
      name: "propose_update_invoice" as const,
      description:
        "Propose an update to an existing invoice. The server executes the update " +
        "deterministically via the existing update service and returns a receipt. " +
        "Only works on ONE invoice per call. Bulk updates are not supported.",
      parameters: {
        type: "object",
        properties: {
          invoiceNumber: {
            type: "string",
            description: "The invoice number to update (e.g. INV-2026-1047).",
          },
          changes: {
            type: "object",
            description: "Fields to change. At least one field is required.",
            properties: {
              status: {
                type: "string",
                enum: ["Draft", "Pending", "Overdue", "Paid"],
                description: "New status for the invoice.",
              },
              amountCents: { type: "integer", description: "New amount in cents." },
              dueAt: { type: "string", description: "New due date (YYYY-MM-DD)." },
              description: { type: "string", description: "New description." },
            },
            additionalProperties: false,
          },
          humanCommand: {
            type: "string",
            description: "The original human-readable command, used for the audit log.",
          },
        },
        required: ["invoiceNumber", "changes", "humanCommand"],
        additionalProperties: false,
      },
    },
  },
  {
    type: "function" as const,
    function: {
      name: "propose_create_invoice" as const,
      description:
        "Propose creating a new invoice. The server resolves the account name and " +
        "either creates the invoice directly (if the account is found) or returns a " +
        "prefilled form for the user to complete.",
      parameters: {
        type: "object",
        properties: {
          accountName: {
            type: "string",
            description: "The account name to create the invoice for.",
          },
          amountCents: { type: "integer", description: "Invoice amount in cents." },
          status: {
            type: "string",
            enum: ["Draft", "Pending", "Overdue", "Paid"],
            description: "Invoice status. Default: Pending.",
          },
          issuedAt: {
            type: "string",
            description: "Issue date (YYYY-MM-DD). Default: today.",
          },
          dueAt: {
            type: "string",
            description: "Due date (YYYY-MM-DD). Default: today.",
          },
          description: { type: "string", description: "Invoice description." },
          humanCommand: {
            type: "string",
            description: "The original human-readable command, used for the audit log.",
          },
        },
        required: ["accountName", "amountCents", "humanCommand"],
        additionalProperties: false,
      },
    },
  },
  {
    type: "function" as const,
    function: {
      name: "propose_delete_invoice" as const,
      description:
        "Propose deletion of a single invoice. The server prepares a deletion " +
        "confirmation (human-in-the-loop). The invoice is NOT deleted until the " +
        "user confirms. Only works on ONE invoice per call.",
      parameters: {
        type: "object",
        properties: {
          invoiceNumber: {
            type: "string",
            description: "The invoice number to delete (e.g. INV-2026-1052).",
          },
        },
        required: ["invoiceNumber"],
        additionalProperties: false,
      },
    },
  },
] as const;

export const ALL_AGENT_TOOL_SCHEMAS = [
  ...AGENT_TOOL_SCHEMAS,
  ...WRITE_TOOL_SCHEMAS,
] as const;
