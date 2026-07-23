export const AGENT_TOOL_SCHEMAS = [
  {
    type: "function" as const,
    function: {
      name: "query_invoices" as const,
      description:
        "Query invoices with optional filters, sorting, and limit. Use for listing, " +
        "finding specific invoices by criteria, or getting the top/bottom N by a dimension. " +
        "To find a single invoice by number, use get_invoice instead.",
      parameters: {
        type: "object",
        properties: {
          statuses: {
            type: "array",
            items: { type: "string", enum: ["Draft", "Pending", "Overdue", "Paid"] },
            description: "Filter by one or more statuses (OR logic).",
          },
          accountNames: {
            type: "array",
            items: { type: "string" },
            description: "Filter by one or more account names (OR logic, case-insensitive).",
          },
          minimumAmountCents: {
            type: "integer",
            description: "Minimum amount in cents (exclusive).",
          },
          maximumAmountCents: {
            type: "integer",
            description: "Maximum amount in cents (inclusive).",
          },
          dueFrom: { type: "string", description: "Due date lower bound (YYYY-MM-DD)." },
          dueTo: { type: "string", description: "Due date upper bound (YYYY-MM-DD)." },
          issuedFrom: { type: "string", description: "Issue date lower bound (YYYY-MM-DD)." },
          issuedTo: { type: "string", description: "Issue date upper bound (YYYY-MM-DD)." },
          sortBy: {
            type: "string",
            enum: ["amount", "dueAt", "issuedAt", "invoiceNumber"],
            description: "Field to sort by. Default: invoiceNumber ascending.",
          },
          sortDir: { type: "string", enum: ["asc", "desc"], description: "Sort direction." },
          limit: { type: "integer", description: "Maximum number of results to return." },
        },
        additionalProperties: false,
      },
    },
  },
  {
    type: "function" as const,
    function: {
      name: "query_accounts" as const,
      description:
        "Query accounts with optional filters, sorting, and limit. Returns compact rows " +
        "including open invoice counts and amounts.",
      parameters: {
        type: "object",
        properties: {
          status: { type: "string", enum: ["Active", "At Risk", "Lead", "Churned"] },
          search: { type: "string", description: "Search by name, contact name, or email." },
          sortBy: {
            type: "string",
            enum: ["name", "openAmount", "mrr"],
            description: "Field to sort by. Default: name ascending.",
          },
          sortDir: { type: "string", enum: ["asc", "desc"] },
          limit: { type: "integer" },
        },
        additionalProperties: false,
      },
    },
  },
  {
    type: "function" as const,
    function: {
      name: "aggregate_invoices" as const,
      description:
        "Compute aggregate values (count, sum, avg, min, max) over invoices matching " +
        "the given filters. Optionally group by status or account. The server computes " +
        "every figure — never supply your own numbers.",
      parameters: {
        type: "object",
        properties: {
          groupBy: {
            type: "string",
            enum: ["status", "account", "none"],
            description: "Group results by this dimension. Default: none.",
          },
          metric: {
            type: "string",
            enum: ["count", "sum", "avg", "min", "max"],
            description: "The aggregate to compute. 'count' ignores the field parameter.",
          },
          field: {
            type: "string",
            description: "Field to aggregate. Default: amountCents. Ignored when metric is count.",
          },
          filter: {
            type: "object",
            properties: {
              statuses: {
                type: "array",
                items: { type: "string", enum: ["Draft", "Pending", "Overdue", "Paid"] },
              },
              accountNames: { type: "array", items: { type: "string" } },
              minimumAmountCents: { type: "integer" },
              maximumAmountCents: { type: "integer" },
              dueFrom: { type: "string" },
              dueTo: { type: "string" },
              issuedFrom: { type: "string" },
              issuedTo: { type: "string" },
            },
            additionalProperties: false,
          },
        },
        required: ["metric"],
        additionalProperties: false,
      },
    },
  },
  {
    type: "function" as const,
    function: {
      name: "get_invoice" as const,
      description:
        "Get full details for a single invoice by its invoice number (e.g. INV-2026-1047).",
      parameters: {
        type: "object",
        properties: {
          invoiceNumber: { type: "string", description: "The invoice number to look up." },
        },
        required: ["invoiceNumber"],
        additionalProperties: false,
      },
    },
  },
  {
    type: "function" as const,
    function: {
      name: "get_account" as const,
      description:
        "Get full details for a single account by its name (e.g. 'Acme Robotics').",
      parameters: {
        type: "object",
        properties: {
          name: { type: "string", description: "The account name to look up." },
        },
        required: ["name"],
        additionalProperties: false,
      },
    },
  },
  {
    type: "function" as const,
    function: {
      name: "get_dashboard_metrics" as const,
      description:
        "Get high-level dashboard metrics: counts and totals by status, active MRR, " +
        "at-risk accounts, and current-month aggregates.",
      parameters: { type: "object", properties: {}, additionalProperties: false },
    },
  },
  {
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
          blocks: {
            type: "array",
            description: "Ordered blocks to render: metrics, tables, charts, and notes.",
            items: {
              type: "object",
              properties: {
                kind: {
                  type: "string",
                  enum: ["metrics", "table", "chart", "note"],
                  description: "Block type.",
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
  },
] as const;
