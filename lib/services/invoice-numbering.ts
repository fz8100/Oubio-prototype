import { PrismaClient } from "@prisma/client";

/**
 * Derives the next invoice number after the seeded fixture.
 * After reset the first generated number must be INV-2026-1055.
 *
 * This reads the highest invoice number row directly rather than
 * relying on auto-increment, because invoiceNumber is a semantic
 * string field, not an auto-column.
 */
export async function getNextInvoiceNumber(prisma: PrismaClient): Promise<string> {
  const highest = await prisma.invoice.findFirst({
    orderBy: { invoiceNumber: "desc" },
    select: { invoiceNumber: true },
  });

  if (!highest) {
    // No invoices exist — first ever generated is 1055
    return "INV-2026-1055";
  }

  // Extract numeric suffix and increment
  const match = highest.invoiceNumber.match(/INV-\d{4}-(\d+)/);
  if (!match) {
    throw new Error(`Unexpected invoice number format: ${highest.invoiceNumber}`);
  }

  const next = Number(match[1]) + 1;
  return `INV-2026-${next.toString().padStart(4, "0")}`;
}
