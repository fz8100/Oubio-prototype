"use client";

import { useQuery } from "@tanstack/react-query";
import { apiGet } from "@/lib/api-client";
import type { DashboardData } from "@/lib/queries/dashboard";
import { dashboardDataSchema } from "@/lib/api-schemas";

export function useDashboard() {
  return useQuery<DashboardData>({
    queryKey: ["dashboard"],
    queryFn: () => apiGet("/api/dashboard", dashboardDataSchema),
    staleTime: 15_000,
  });
}
