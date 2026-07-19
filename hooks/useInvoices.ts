"use client";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiGet } from "@/lib/api-client";
import type { InvoiceRow } from "@/lib/queries/invoices";

export interface InvoiceUpdatePayload {
  accountId: string;
  description: string;
  amountCents: number;
  status: string;
  issuedAt: string;
  dueAt: string;
  expectedVersion: number;
}

export function useInvoices(
  params: {
    status?: string;
    search?: string;
    dateFrom?: string;
    dateTo?: string;
  } = {},
) {
  const sp = new URLSearchParams();
  if (params.status) sp.set("status", params.status);
  if (params.search) sp.set("search", params.search);
  if (params.dateFrom) sp.set("dateFrom", params.dateFrom);
  if (params.dateTo) sp.set("dateTo", params.dateTo);

  return useQuery<InvoiceRow[]>({
    queryKey: ["invoices", params],
    queryFn: () => apiGet<InvoiceRow[]>(`/api/invoices?${sp.toString()}`),
    staleTime: 15_000,
  });
}

export function useUpdateInvoice() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: InvoiceUpdatePayload }) => {
      const res = await fetch(`/api/invoices/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      const json = await res.json();
      if (!json.ok) {
        throw new Error(json.error?.message ?? "Update failed");
      }
      return json.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["invoices"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    },
  });
}
