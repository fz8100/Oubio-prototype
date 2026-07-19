import { prisma } from "@/lib/db";
import { z } from "zod";

export const invoiceFilterSchema = z.object({
  status: z.enum(["Draft", "Pending", "Overdue", "Paid"]).optional(),
  minimumAmountCents: z.coerce.number().int().positive().optional(),
  accountName: z.string().optional(),
  search: z.string().optional(),
  dateFrom: z.string().optional(),
  dateTo: z.string().optional(),
});

export type InvoiceFilter = z.infer<typeof invoiceFilterSchema>;

export interface InvoiceRow {
  id: string;
  invoiceNumber: string;
  accountName: string;
  amountCents: number;
  status: string;
  issuedAt: Date;
  dueAt: Date;
  description: string;
  version: number;
  updatedAt: Date;
}

export async function listInvoices(filter: InvoiceFilter = {}): Promise<InvoiceRow[]> {
  const where: Record<string, unknown> = {};

  if (filter.status) {
    where.status = filter.status;
  }

  if (filter.minimumAmountCents) {
    where.amountCents = { gt: filter.minimumAmountCents };
  }

  if (filter.accountName) {
    where.account = { name: { contains: filter.accountName } };
  }

  if (filter.search) {
    where.OR = [
      { invoiceNumber: { contains: filter.search } },
      { account: { name: { contains: filter.search } } },
    ];
  }

  if (filter.dateFrom || filter.dateTo) {
    const issuedAt: Record<string, Date> = {};
    if (filter.dateFrom) issuedAt.gte = new Date(filter.dateFrom);
    if (filter.dateTo) issuedAt.lte = new Date(filter.dateTo);
    where.issuedAt = issuedAt;
  }

  const invoices = await prisma.invoice.findMany({
    where: where as Record<string, unknown>,
    include: { account: { select: { name: true } } },
    orderBy: { createdAt: "desc" },
  });

  return invoices.map((inv) => ({
    id: inv.id,
    invoiceNumber: inv.invoiceNumber,
    accountName: inv.account.name,
    amountCents: inv.amountCents,
    status: inv.status,
    issuedAt: inv.issuedAt,
    dueAt: inv.dueAt,
    description: inv.description,
    version: inv.version,
    updatedAt: inv.updatedAt,
  }));
}

export async function getInvoiceById(id: string): Promise<InvoiceRow | null> {
  const inv = await prisma.invoice.findUnique({
    where: { id },
    include: { account: { select: { name: true } } },
  });

  if (!inv) return null;

  return {
    id: inv.id,
    invoiceNumber: inv.invoiceNumber,
    accountName: inv.account.name,
    amountCents: inv.amountCents,
    status: inv.status,
    issuedAt: inv.issuedAt,
    dueAt: inv.dueAt,
    description: inv.description,
    version: inv.version,
    updatedAt: inv.updatedAt,
  };
}

export async function getInvoiceByNumber(
  invoiceNumber: string,
): Promise<InvoiceRow | null> {
  const inv = await prisma.invoice.findUnique({
    where: { invoiceNumber },
    include: { account: { select: { name: true } } },
  });

  if (!inv) return null;

  return {
    id: inv.id,
    invoiceNumber: inv.invoiceNumber,
    accountName: inv.account.name,
    amountCents: inv.amountCents,
    status: inv.status,
    issuedAt: inv.issuedAt,
    dueAt: inv.dueAt,
    description: inv.description,
    version: inv.version,
    updatedAt: inv.updatedAt,
  };
}
