"use client";

import { useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiGet, apiRequest } from "@/lib/api-client";
import type { AccountRow } from "@/lib/queries/accounts";
import { accountRowSchema, accountRowsSchema } from "@/lib/api-schemas";
import { consumeOubioCachesDirty } from "@/lib/oubio-cache";

export interface AccountUpdatePayload {
  name: string;
  industry: string;
  ownerName: string;
  status: string;
  plan: string;
  mrrCents: number;
  contactName: string;
  contactEmail: string;
  expectedVersion: number;
}

export function useAccounts(
  params: { status?: string; search?: string; sortBy?: string } = {},
) {
  const queryClient = useQueryClient();

  // Consume a workspace mutation flag set on another page so the next
  // CRM mount after a workspace action re-fetches the live state.
  useEffect(() => {
    if (consumeOubioCachesDirty()) {
      queryClient.invalidateQueries({ queryKey: ["accounts"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      queryClient.invalidateQueries({ queryKey: ["invoices"] });
    }
  }, [queryClient]);

  // Listen for Oubio mutations while the CRM page is already mounted.
  useEffect(() => {
    function onOubioMutation() {
      queryClient.invalidateQueries({ queryKey: ["accounts"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      queryClient.invalidateQueries({ queryKey: ["invoices"] });
    }
    window.addEventListener("oubio:invoice-updated", onOubioMutation);
    window.addEventListener("oubio:history-changed", onOubioMutation);
    return () => {
      window.removeEventListener("oubio:invoice-updated", onOubioMutation);
      window.removeEventListener("oubio:history-changed", onOubioMutation);
    };
  }, [queryClient]);

  const searchParams = new URLSearchParams();
  if (params.status) searchParams.set("status", params.status);
  if (params.search) searchParams.set("search", params.search);
  if (params.sortBy) searchParams.set("sortBy", params.sortBy);

  return useQuery<AccountRow[]>({
    queryKey: ["accounts", params],
    queryFn: () => apiGet(`/api/accounts?${searchParams.toString()}`, accountRowsSchema),
    staleTime: 15_000,
  });
}

export function useUpdateAccount() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: AccountUpdatePayload }) =>
      apiRequest(`/api/accounts/${encodeURIComponent(id)}`, accountRowSchema, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["accounts"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      queryClient.invalidateQueries({ queryKey: ["invoices"] });
    },
  });
}
