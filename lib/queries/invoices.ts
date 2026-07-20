import { prisma } from "@/lib/db";
import { z } from "zod";
import { dateOnlySchema } from "@/lib/date-only";
import { utcMidnightFromDateOnly, startOfFollowingUtcDayFromString } from "@/lib/dates";

export const invoiceFilterSchema = z
  .object({
    status: z.enum(["Draft", "Pending", "Overdue", "Paid"]).optional(),
    minimumAmountCents: z
      .string()
      .regex(/^\d+$/)
      .transform(Number)
      .pipe(z.number().int().safe().positive())
      .or(z.number().int().safe().positive())
      .optional(),
    accountName: z.string().trim().min(1).optional(),
    search: z.string().trim().min(1).optional(),
    dateFrom: dateOnlySchema.optional(),
    dateTo: dateOnlySchema.optional(),
  })
  .strict()
  .refine(
    (filter) => !filter.dateFrom || !filter.dateTo || filter.dateTo >= filter.dateFrom,
    {
      message: "The end date must be on or after the start date",
      path: ["dateTo"],
    },
  );

export type InvoiceFilter = z.infer<typeof invoiceFilterSchema>;

export interface InvoiceRow {
  id: string;
  invoiceNumber: string;
  accountId: string;
  accountName: string;
  amountCents: number;
  status: string;
  issuedAt: Date;
  dueAt: Date;
  description: string;
  version: number;
  createdAt: Date;
  updatedAt: Date;
}

export async function listInvoices(filter: InvoiceFilter = {}): Promise<InvoiceRow[]> {
  const where: Record<string, unknown> = {};

  if (filter.status) {
    where.status = filter.status;
  }

  if (filter.minimumAmountCents !== undefined) {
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
    if (filter.dateFrom) {
      issuedAt.gte = utcMidnightFromDateOnly(filter.dateFrom);
    }
    if (filter.dateTo) {
      issuedAt.lt = startOfFollowingUtcDayFromString(filter.dateTo);
    }
    where.issuedAt = issuedAt;
  }

  const invoices = await prisma.invoice.findMany({
    where: where as Record<string, unknown>,
    include: { account: { select: { id: true, name: true } } },
    orderBy: [{ createdAt: "desc" }, { invoiceNumber: "desc" }],
  });

  return invoices.map((inv) => ({
    id: inv.id,
    invoiceNumber: inv.invoiceNumber,
    accountId: inv.account.id,
    accountName: inv.account.name,
    amountCents: inv.amountCents,
    status: inv.status,
    issuedAt: inv.issuedAt,
    dueAt: inv.dueAt,
    description: inv.description,
    version: inv.version,
    createdAt: inv.createdAt,
    updatedAt: inv.updatedAt,
  }));
}

export async function getInvoiceById(id: string): Promise<InvoiceRow | null> {
  const inv = await prisma.invoice.findUnique({
    where: { id },
    include: { account: { select: { id: true, name: true } } },
  });

  if (!inv) return null;

  return {
    id: inv.id,
    invoiceNumber: inv.invoiceNumber,
    accountId: inv.account.id,
    accountName: inv.account.name,
    amountCents: inv.amountCents,
    status: inv.status,
    issuedAt: inv.issuedAt,
    dueAt: inv.dueAt,
    description: inv.description,
    version: inv.version,
    createdAt: inv.createdAt,
    updatedAt: inv.updatedAt,
  };
}

export async function getInvoiceByNumber(
  invoiceNumber: string,
): Promise<InvoiceRow | null> {
  const inv = await prisma.invoice.findUnique({
    where: { invoiceNumber },
    include: { account: { select: { id: true, name: true } } },
  });

  if (!inv) return null;

  return {
    id: inv.id,
    invoiceNumber: inv.invoiceNumber,
    accountId: inv.account.id,
    accountName: inv.account.name,
    amountCents: inv.amountCents,
    status: inv.status,
    issuedAt: inv.issuedAt,
    dueAt: inv.dueAt,
    description: inv.description,
    version: inv.version,
    createdAt: inv.createdAt,
    updatedAt: inv.updatedAt,
  };
}
