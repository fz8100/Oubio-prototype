import { NextRequest, NextResponse } from "next/server";
import { getDataSource } from "@/lib/data-source";
import { listInvoices, invoiceFilterSchema } from "@/lib/queries/invoices";
import { ok, toHttpError, validationError } from "@/lib/errors";
import { parseSearchParams } from "@/lib/http/request-validation";

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const rawFilter = parseSearchParams(searchParams);

    const parsed = invoiceFilterSchema.safeParse(rawFilter);
    if (!parsed.success) {
      const err = toHttpError(validationError("Invalid invoice filter parameters"));
      return NextResponse.json(err.body, { status: err.status });
    }

    const ds = getDataSource();
    const invoices = await listInvoices(ds, parsed.data);
    return NextResponse.json(ok(invoices));
  } catch (error) {
    const err = toHttpError(error);
    return NextResponse.json(err.body, { status: err.status });
  }
}
