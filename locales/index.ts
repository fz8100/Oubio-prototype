import common from "./en/common.json";
import navigation from "./en/navigation.json";
import crmDashboard from "./en/crmDashboard.json";
import accounts from "./en/accounts.json";
import invoices from "./en/invoices.json";
import workspace from "./en/workspace.json";
import canvas from "./en/canvas.json";
import history from "./en/history.json";
import errors from "./en/errors.json";
import demo from "./en/demo.json";

const namespaces = {
  common,
  navigation,
  crmDashboard,
  accounts,
  invoices,
  workspace,
  canvas,
  history,
  errors,
  demo,
} as const;

type Namespace = keyof typeof namespaces;
type Keys<T> = T extends Record<string, unknown> ? keyof T : never;

function isNamespace(value: string): value is Namespace {
  return Object.prototype.hasOwnProperty.call(namespaces, value);
}

function getStringProperty(value: object, key: string): string | undefined {
  if (!Object.prototype.hasOwnProperty.call(value, key)) return undefined;
  const result: unknown = Reflect.get(value, key);
  return typeof result === "string" ? result : undefined;
}

function missingTranslation(key: string): string {
  if (process.env.NODE_ENV === "development") {
    throw new Error(`Missing English translation: "${key}"`);
  }
  return common.translationUnavailable;
}

/**
 * Type-safe translation function.
 *
 * Usage: t("common.save"), t("navigation.sidebarTooltip", { page: "Accounts" })
 */
export function t<N extends Namespace, K extends Keys<(typeof namespaces)[N]>>(
  key: `${N}.${K & string}`,
  params?: Record<string, string | number>,
): string {
  const [ns, ...rest] = key.split(".");
  const k = rest.join(".");

  if (!ns || !isNamespace(ns)) return missingTranslation(key);

  const namespaceData = namespaces[ns];
  const value = getStringProperty(namespaceData, k);
  if (value === undefined) return missingTranslation(key);

  if (!params) return value;

  return value.replace(/\{\{(\w+)\}\}/g, (_match: string, name: string) =>
    String(params[name] ?? `{{${name}}}`),
  );
}
