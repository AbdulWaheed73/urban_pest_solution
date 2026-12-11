"use client";

import { useQuery } from "@tanstack/react-query";
import type { AdminDashboard } from "@/lib/portal/data/dashboard";
import { apiFetch, type ApiError } from "./use-list-query";

/** Live admin dashboard. `initialData` comes from the server render so the first paint is instant. */
export function useDashboard(initialData?: AdminDashboard) {
  return useQuery<AdminDashboard, ApiError>({
    queryKey: ["admin-dashboard"],
    queryFn: ({ signal }) => apiFetch<AdminDashboard>("/api/portal/dashboard", { signal }),
    initialData,
    // The server render is fresh: skip the immediate refetch on mount, then poll.
    staleTime: 30_000,
    refetchInterval: 60_000,
    refetchIntervalInBackground: false,
  });
}
