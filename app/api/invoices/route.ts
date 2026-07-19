import { NextRequest, NextResponse } from "next/server";
import { listInvoices, invoiceFilterSchema } from "@/lib/queries/invoices";
import { ok, toHttpError, validationError } from "@/lib/errors";

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const rawFilter: Record<string, string> = {};
    const status = searchParams.get("status");
    const minimumAmountCents = searchParams.get("minimumAmountCents");
    const accountName = searchParams.get("accountName");
    const search = searchParams.get("search");
    const dateFrom = searchParams.get("dateFrom");
    const dateTo = searchParams.get("dateTo");

    if (status) rawFilter.status = status;
    if (minimumAmountCents) rawFilter.minimumAmountCents = minimumAmountCents;
    if (accountName) rawFilter.accountName = accountName;
    if (search) rawFilter.search = search;
    if (dateFrom) rawFilter.dateFrom = dateFrom;
    if (dateTo) rawFilter.dateTo = dateTo;

    const parsed = invoiceFilterSchema.safeParse(rawFilter);
    if (!parsed.success) {
      const err = toHttpError(validationError("Invalid invoice filter parameters"));
      return NextResponse.json(err.body, { status: err.status });
    }

    const invoices = await listInvoices(parsed.data);
    return NextResponse.json(ok(invoices));
  } catch (error) {
    const err = toHttpError(error);
    return NextResponse.json(err.body, { status: err.status });
  }
}
