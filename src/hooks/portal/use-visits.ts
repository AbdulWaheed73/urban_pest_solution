"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import type { VisitAdminDetail, VisitsSummary } from "@/lib/portal/data/visits-admin";
import type { ReviewValues } from "@/lib/portal/schemas/visits";
import { apiFetch, buildListQuery, useApiMutation, type ApiError } from "./use-list-query";

export function useVisitsSummary(range: { from: string; to: string }) {
  return useQuery<VisitsSummary, ApiError>({
    queryKey: ["visits-summary", range],
    queryFn: ({ signal }) =>
      apiFetch<VisitsSummary>(`/api/portal/visits/summary?${buildListQuery({ page: 1, pageSize: 1, ...range })}`, { signal }),
  });
}

export function useVisit(id: string) {
  return useQuery<VisitAdminDetail, ApiError>({
    queryKey: ["visit", id],
    queryFn: ({ signal }) => apiFetch<VisitAdminDetail>(`/api/portal/visits/${id}`, { signal }),
  });
}

function useInvalidateVisits() {
  const queryClient = useQueryClient();
  const router = useRouter();
  return async (id: string) => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["visits"] }),
      queryClient.invalidateQueries({ queryKey: ["visits-summary"] }),
      queryClient.invalidateQueries({ queryKey: ["visit", id] }),
    ]);
    router.refresh();
  };
}

export function useReviewVisit(id: string) {
  const invalidate = useInvalidateVisits();
  return useApiMutation<unknown, ReviewValues>({
    mutationFn: (body) => apiFetch(`/api/portal/visits/${id}/review`, { method: "POST", body: JSON.stringify(body) }),
    onSuccess: async (_d, vars) => {
      toast.success(vars.action === "approve" ? "Visit approved" : "Visit rejected");
      await invalidate(id);
    },
  });
}

export function useAddVisitNote(id: string) {
  const invalidate = useInvalidateVisits();
  return useApiMutation<unknown, { note: string }>({
    mutationFn: (body) => apiFetch(`/api/portal/visits/${id}/note`, { method: "POST", body: JSON.stringify(body) }),
    onSuccess: async () => {
      toast.success("Note saved");
      await invalidate(id);
    },
  });
}
