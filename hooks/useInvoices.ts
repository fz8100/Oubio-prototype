"use client";

import { useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiGet, apiRequest } from "@/lib/api-client";
import type { InvoiceRow } from "@/lib/queries/invoices";
import { invoiceRowSchema, invoiceRowsSchema } from "@/lib/api-schemas";
import { consumeOubioCachesDirty } from "@/lib/oubio-cache";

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
  const queryClient = useQueryClient();

  // Consume a workspace mutation flag set on another page so the next
  // CRM mount after a workspace action re-fetches the live state.
  useEffect(() => {
    if (consumeOubioCachesDirty()) {
      queryClient.invalidateQueries({ queryKey: ["invoices"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      queryClient.invalidateQueries({ queryKey: ["accounts"] });
    }
  }, [queryClient]);

  // Listen for Oubio mutations while the CRM page is already mounted.
  useEffect(() => {
    function onOubioMutation() {
      queryClient.invalidateQueries({ queryKey: ["invoices"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      queryClient.invalidateQueries({ queryKey: ["accounts"] });
    }
    window.addEventListener("oubio:invoice-updated", onOubioMutation);
    window.addEventListener("oubio:history-changed", onOubioMutation);
    return () => {
      window.removeEventListener("oubio:invoice-updated", onOubioMutation);
      window.removeEventListener("oubio:history-changed", onOubioMutation);
    };
  }, [queryClient]);

  const sp = new URLSearchParams();
  if (params.status) sp.set("status", params.status);
  if (params.search) sp.set("search", params.search);
  if (params.dateFrom) sp.set("dateFrom", params.dateFrom);
  if (params.dateTo) sp.set("dateTo", params.dateTo);

  return useQuery<InvoiceRow[]>({
    queryKey: ["invoices", params],
    queryFn: () => apiGet(`/api/invoices?${sp.toString()}`, invoiceRowsSchema),
    staleTime: 15_000,
  });
}

export function useUpdateInvoice() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: InvoiceUpdatePayload }) =>
      apiRequest(`/api/invoices/${encodeURIComponent(id)}`, invoiceRowSchema, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["invoices"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      queryClient.invalidateQueries({ queryKey: ["accounts"] });
    },
  });
}
