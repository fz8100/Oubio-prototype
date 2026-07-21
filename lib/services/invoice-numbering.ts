import type { DataSource } from "@/lib/data-source";

/**
 * Derives the next invoice number after the seeded fixture.
 * After reset the first generated number must be INV-2026-1055.
 *
 * Reads the highest invoice number row directly rather than relying
 * on auto-increment, because invoiceNumber is a semantic string field,
 * not an auto-column.
 */
export async function getNextInvoiceNumber(ds: DataSource): Promise<string> {
  const highest = await ds.invoices.highestInvoiceNumber();
  if (!highest) {
    return "INV-2026-1055";
  }
  const match = highest.match(/INV-\d{4}-(\d+)/);
  if (!match) {
    throw new Error(`Unexpected invoice number format: ${highest}`);
  }
  const next = Number(match[1]) + 1;
  return `INV-2026-${next.toString().padStart(4, "0")}`;
}
