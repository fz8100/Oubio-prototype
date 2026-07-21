import { isFounderSandbox } from "@/lib/env";

/**
 * Returns true when the hosted demo session isolation mode is active.
 * In FOUNDER_SANDBOX mode, the owner manages DynamoDB directly and
 * session-isolation buttons are hidden.
 */
export function isSessionIsolated(): boolean {
  return !isFounderSandbox();
}
