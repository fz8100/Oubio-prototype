"use client";

import { useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { apiGet } from "@/lib/api-client";
import type { DashboardData } from "@/lib/queries/dashboard";
import { dashboardDataSchema } from "@/lib/api-schemas";
import { consumeOubioCachesDirty } from "@/lib/oubio-cache";

export function useDashboard() {
  const queryClient = useQueryClient();

  // Consume a workspace mutation flag set on another page so the next
  // CRM mount after a workspace action re-fetches the live state.
  useEffect(() => {
    if (consumeOubioCachesDirty()) {
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      queryClient.invalidateQueries({ queryKey: ["invoices"] });
      queryClient.invalidateQueries({ queryKey: ["accounts"] });
    }
  }, [queryClient]);

  // Listen for Oubio mutations while the CRM dashboard is already mounted.
  useEffect(() => {
    function onOubioMutation() {
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      queryClient.invalidateQueries({ queryKey: ["invoices"] });
      queryClient.invalidateQueries({ queryKey: ["accounts"] });
    }
    window.addEventListener("oubio:invoice-updated", onOubioMutation);
    window.addEventListener("oubio:history-changed", onOubioMutation);
    return () => {
      window.removeEventListener("oubio:invoice-updated", onOubioMutation);
      window.removeEventListener("oubio:history-changed", onOubioMutation);
    };
  }, [queryClient]);

  return useQuery<DashboardData>({
    queryKey: ["dashboard"],
    queryFn: () => apiGet("/api/dashboard", dashboardDataSchema),
    staleTime: 15_000,
  });
}
