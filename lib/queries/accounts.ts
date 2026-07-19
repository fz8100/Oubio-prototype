import { prisma } from "@/lib/db";
import { z } from "zod";

export const accountFilterSchema = z.object({
  status: z.enum(["Active", "At Risk", "Lead", "Churned"]).optional(),
  search: z.string().optional(),
  sortBy: z.enum(["name_asc", "name_desc", "mrr_desc", "mrr_asc"]).optional(),
});

export type AccountFilter = z.infer<typeof accountFilterSchema>;

export interface AccountRow {
  id: string;
  name: string;
  industry: string;
  ownerName: string;
  status: string;
  plan: string;
  mrrCents: number;
  contactName: string;
  contactEmail: string;
  version: number;
  openInvoiceCount: number;
  updatedAt: Date;
}

const sortMap: Record<string, Record<string, "asc" | "desc">> = {
  name_asc: { name: "asc" },
  name_desc: { name: "desc" },
  mrr_desc: { mrrCents: "desc" },
  mrr_asc: { mrrCents: "asc" },
};

export async function listAccounts(filter: AccountFilter = {}): Promise<AccountRow[]> {
  const where: Record<string, unknown> = {};

  if (filter.status) {
    where.status = filter.status;
  }

  if (filter.search) {
    where.OR = [
      { name: { contains: filter.search } },
      { contactName: { contains: filter.search } },
      { contactEmail: { contains: filter.search } },
    ];
  }

  const orderBy = filter.sortBy ? sortMap[filter.sortBy] : { name: "asc" as const };

  const accounts = await prisma.account.findMany({
    where: where as Record<string, unknown>,
    include: {
      invoices: {
        where: { status: { in: ["Pending", "Overdue"] } },
        select: { amountCents: true },
      },
    },
    orderBy,
  });

  return accounts.map((acc) => ({
    id: acc.id,
    name: acc.name,
    industry: acc.industry,
    ownerName: acc.ownerName,
    status: acc.status,
    plan: acc.plan,
    mrrCents: acc.mrrCents,
    contactName: acc.contactName,
    contactEmail: acc.contactEmail,
    version: acc.version,
    openInvoiceCount: acc.invoices.length,
    updatedAt: acc.updatedAt,
  }));
}

export async function getAccountById(id: string): Promise<AccountRow | null> {
  const acc = await prisma.account.findUnique({
    where: { id },
    include: {
      invoices: {
        where: { status: { in: ["Pending", "Overdue"] } },
        select: { amountCents: true },
      },
    },
  });

  if (!acc) return null;

  return {
    id: acc.id,
    name: acc.name,
    industry: acc.industry,
    ownerName: acc.ownerName,
    status: acc.status,
    plan: acc.plan,
    mrrCents: acc.mrrCents,
    contactName: acc.contactName,
    contactEmail: acc.contactEmail,
    version: acc.version,
    openInvoiceCount: acc.invoices.length,
    updatedAt: acc.updatedAt,
  };
}
