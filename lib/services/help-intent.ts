const GREETING_ONLY =
  /^(hi|hey|hello|yo|greetings|help|what can (you|oubio) do|get(ting)? started|capabilities|options|menu)[\s!?.,]*$/i;
const GREETING_PREFIX = /^(hi|hey|hello|yo|greetings|help)\b/i;
const DOMAIN_KEYWORDS =
  /\b(invoice|invoices|account|accounts|overdue|pending|paid|draft|drafts|outstanding|show|list|find|mark|update|change|set|delete|create|compare|undo|balance|owe|owed|revenue|due)\b/i;

export function detectHelpIntent(normalized: string): boolean {
  const t = normalized.trim();
  if (GREETING_ONLY.test(t)) return true;
  if (GREETING_PREFIX.test(t) && !DOMAIN_KEYWORDS.test(t)) return true;
  return false;
}
