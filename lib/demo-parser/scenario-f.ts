import type { PlannerResult } from "@/lib/planner/schema";

export function tryParseScenarioF(
  input: string,
  normalized: string,
): PlannerResult | null {
  const undoMatch =
    /\bundo\s+(?:the\s+)?last\s+(?:invoice\s+)?(update|create|delete|action)\b/i.exec(
      normalized,
    );
  if (!undoMatch) return null;

  const raw = undoMatch[1]?.toLowerCase();
  const actionTypeMap: Record<
    string,
    "UPDATE_INVOICE" | "CREATE_INVOICE" | "DELETE_INVOICE" | undefined
  > = {
    update: "UPDATE_INVOICE",
    create: "CREATE_INVOICE",
    delete: "DELETE_INVOICE",
  };

  return {
    intent: "UNDO",
    operation: "undo_last",
    arguments: { actionType: actionTypeMap[raw ?? ""] },
    presentationKey: "undo_result",
    humanReadable: input.trim(),
  };
}
