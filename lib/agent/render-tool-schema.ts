/**
 * Rich render tool schema that exposes per-kind fields so the model
 * knows exactly what each block kind requires. The server remains
 * tolerant — extra fields are ignored, unknown keys are dropped.
 */

export const RENDER_TOOL_SCHEMA = {
  type: "function" as const,
  function: {
    name: "render" as const,
    description:
      "Render the final answer once the necessary data has been gathered. " +
      "Build a canvas document with metrics, tables, charts, and/or narrative notes. " +
      "The server computes every figure — you supply structure, labels, and prose only.",
    parameters: {
      type: "object",
      properties: {
        title: { type: "string", description: "Concise heading for the result." },
        subtitle: { type: "string", description: "Optional supporting detail below the title." },
        narrative: { type: "string", description: "Optional executive summary shown before blocks." },
        blocks: {
          type: "array",
          description:
            "Ordered blocks to render. Mix metrics, tables, charts, and notes in any order.",
          items: {
            type: "object",
            description:
              "A render block. Use 'kind' to select the block type, then supply the fields for that kind. " +
              "The server computes every value from the data source.",
            properties: {
              kind: {
                type: "string",
                enum: ["metrics", "table", "chart", "note"],
                description: "Block kind. Determines which fields are used.",
              },
              // ===== metrics kind =====
              columns: {
                description:
                  "For metrics blocks: number of grid columns (2, 3, or 4). " +
                  "For table blocks: an array of column definitions, each REQUIRING a " +
                  "'key' plus a 'label' — e.g. [{key:'invoiceNumber',label:'Invoice'}," +
                  "{key:'amountCents',label:'Amount',align:'right',format:'currency'}]. " +
                  "Valid invoice keys: invoiceNumber, accountName, amountCents, status, " +
                  "dueAt, issuedAt, description. Valid account keys: name, status, " +
                  "ownerName, plan, mrrCents, openInvoiceCount, openInvoiceAmountCents.",
              },
              items: {
                type: "array",
                description:
                  "For metrics blocks: array of {label, source} metric items. " +
                  "Each source is one of: {agg,field?,filter?} for server aggregates, " +
                  "or {invoiceNumber,field} for a specific invoice field, " +
                  "or {accountName,field} for a specific account field.",
                items: {
                  type: "object",
                  properties: {
                    label: { type: "string", description: "Display label for the metric." },
                    source: {
                      type: "object",
                      description:
                        "One of: invoice aggregate {agg,field?,filter?}; single {invoiceNumber,field} or {accountName,field}; " +
                        "or ACCOUNT aggregate {accountAgg,field?,status?} for account counts / total MRR.",
                      properties: {
                        agg: { type: "string", enum: ["count", "sum", "avg", "min", "max"], description: "Invoice aggregate function." },
                        field: { type: "string", description: "Field to aggregate (invoice: amountCents; account: mrrCents/openInvoiceAmountCents/openInvoiceCount)." },
                        filter: {
                          type: "object",
                          properties: {
                            statuses: { type: "array", items: { type: "string", enum: ["Draft", "Pending", "Overdue", "Paid"] } },
                            accountNames: { type: "array", items: { type: "string" } },
                            minimumAmountCents: { type: "integer" },
                            maximumAmountCents: { type: "integer" },
                            dueFrom: { type: "string" },
                            dueTo: { type: "string" },
                          },
                        },
                        invoiceNumber: { type: "string", description: "Specific invoice to read a field from." },
                        accountName: { type: "string", description: "Specific account to read a field from." },
                        accountAgg: {
                          type: "string",
                          enum: ["count", "sum"],
                          description: "Aggregate over ACCOUNTS: 'count' of accounts or 'sum' of a field. Use for '# active accounts', '# leads', 'total MRR'.",
                        },
                        status: {
                          type: "string",
                          enum: ["Active", "At Risk", "Lead", "Churned"],
                          description: "For accountAgg: only count/sum accounts with this status.",
                        },
                      },
                    },
                  },
                  required: ["label", "source"],
                },
              },
              // ===== table kind =====
              entity: {
                type: "string",
                enum: ["invoice", "account"],
                description: "For table blocks: entity type ('invoice' or 'account').",
              },
              keys: {
                type: "array",
                items: { type: "string" },
                description:
                  "For table blocks: ordered invoice numbers or account names to display. The server reads real data; unknown keys are dropped.",
              },
              // ===== chart kind =====
              chartType: {
                type: "string",
                enum: ["donut", "bar", "line"],
                description: "For chart blocks: chart type (donut, bar, or line).",
              },
              groupBy: {
                type: "string",
                enum: ["status", "account"],
                description:
                  "For chart blocks: REQUIRED dimension to group by ('status' or 'account'). The server groups invoices by this key before computing series values.",
              },
              categories: {
                type: "array",
                items: { type: "string" },
                description:
                  "For chart blocks: group keys to plot. Must match the groupBy dimension (e.g. ['Pending','Overdue','Paid','Draft'] for status).",
              },
              series: {
                type: "array",
                description:
                  "For chart blocks: series definitions. Each series uses an aggregate source.",
                items: {
                  type: "object",
                  properties: {
                    label: { type: "string", description: "Series label." },
                    source: {
                      type: "object",
                      properties: {
                        agg: { type: "string", enum: ["count", "sum", "avg", "min", "max"], description: "Aggregate." },
                        field: { type: "string", description: "Field (default: amountCents)." },
                        filter: {
                          type: "object",
                          properties: {
                            statuses: { type: "array", items: { type: "string", enum: ["Draft", "Pending", "Overdue", "Paid"] } },
                            accountNames: { type: "array", items: { type: "string" } },
                          },
                        },
                      },
                      required: ["agg"],
                    },
                    semantic: { type: "string", enum: ["neutral", "positive", "warning", "danger", "info"], description: "Color (default: info)." },
                  },
                  required: ["label", "source"],
                },
              },
              // ===== note kind =====
              text: {
                type: "string",
                description: "For note blocks: the prose text to display.",
              },
            },
            required: ["kind"],
          },
        },
      },
      required: ["title", "blocks"],
      additionalProperties: false,
    },
  },
};
