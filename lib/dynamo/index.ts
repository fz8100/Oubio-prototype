import { BaseCrudRepository } from "@/lib/dynamo/base-crud.repository";
import { TABLE_NAME } from "@/lib/dynamo/client";

// ── Safety shim ─────────────────────────────────────────────
// These proxies throw descriptive errors so any remaining stale
// imports can be found and migrated. After Step 12 all call sites
// use getDataSource().accounts etc. from lib/data-source.
// Remove the shim once `npx vitest run` and `npx tsc --noEmit`
// are both green.

function shim(name: string): never {
  throw new Error(
    `Use getDataSource().${name} from lib/data-source instead of importing from lib/dynamo`,
  );
}

export const accounts = new Proxy(
  {},
  {
    get(_target, _prop) {
      shim("accounts");
    },
  },
);

export const invoices = new Proxy(
  {},
  {
    get(_target, _prop) {
      shim("invoices");
    },
  },
);

export const actionLogs = new Proxy(
  {},
  {
    get(_target, _prop) {
      shim("actionLogs");
    },
  },
);

export const pendingActions = new Proxy(
  {},
  {
    get(_target, _prop) {
      shim("pendingActions");
    },
  },
);

export const counters = new Proxy(
  {},
  {
    get(_target, _prop) {
      shim("counters");
    },
  },
);

// Non-repo exports kept for backward compatibility
export const tableName = TABLE_NAME;
export const dataAccess = new BaseCrudRepository();
