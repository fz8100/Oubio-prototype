"use client";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiGet } from "@/lib/api-client";
import type { AccountRow } from "@/lib/queries/accounts";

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
  const searchParams = new URLSearchParams();
  if (params.status) searchParams.set("status", params.status);
  if (params.search) searchParams.set("search", params.search);
  if (params.sortBy) searchParams.set("sortBy", params.sortBy);

  return useQuery<AccountRow[]>({
    queryKey: ["accounts", params],
    queryFn: () => apiGet<AccountRow[]>(`/api/accounts?${searchParams.toString()}`),
    staleTime: 15_000,
  });
}

export function useUpdateAccount() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: AccountUpdatePayload }) => {
      const res = await fetch(`/api/accounts/${id}`, {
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
      queryClient.invalidateQueries({ queryKey: ["accounts"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    },
  });
}
