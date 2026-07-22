const BULK_QUANTIFIERS = /\b(all|every|each|bulk)\b/i;
const WRITE_VERBS = /\b(mark|update|set|delete|change|remove|paid|void)\b/i;
const INVOICE_NUMBER = /INV-\d{4}-\d+/i;

export function detectBulkWriteIntent(normalized: string): boolean {
  if (INVOICE_NUMBER.test(normalized)) return false;
  return BULK_QUANTIFIERS.test(normalized) && WRITE_VERBS.test(normalized);
}
