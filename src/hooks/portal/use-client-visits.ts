"use client";

import { useInfiniteQuery, useQueryClient } from "@tanstack/react-query";
import type { ClientListResult, ClientPhotoRow, ClientVisitConfirmation, ClientVisitRow } from "@/lib/portal/data/client-visits";
import { apiFetch, buildListQuery, useApiMutation, type ApiError } from "./use-list-query";

const PAGE_SIZE = 20;

export interface ClientVisitFilters {
  from: string;
  to: string;
  siteId?: string;
  status?: string;
}

function useLoadMore<T>(key: string, endpoint: string, filters: Record<string, string | undefined>, pageSize: number) {
  return useInfiniteQuery<ClientListResult<T>, ApiError>({
    queryKey: ["client-portal", key, filters, pageSize],
    initialPageParam: 1,
    queryFn: ({ pageParam, signal }) =>
      apiFetch<ClientListResult<T>>(`${endpoint}?${buildListQuery({ ...filters, page: pageParam as number, pageSize })}`, { signal }),
    getNextPageParam: (last) => (last.page * last.pageSize < last.total ? last.page + 1 : undefined),
  });
}

export function useClientVisitsList(filters: ClientVisitFilters) {
  return useLoadMore<ClientVisitRow>("visits", "/api/portal/client/visits", { ...filters }, PAGE_SIZE);
}

export function useClientPhotosList(filters: Omit<ClientVisitFilters, "status">) {
  return useLoadMore<ClientPhotoRow>("photos", "/api/portal/client/photos", { ...filters }, 24);
}

export function useConfirmVisit(visitId: string) {
  const qc = useQueryClient();
  return useApiMutation<ClientVisitConfirmation, { action: "confirm" | "dispute"; note?: string }>({
    mutationFn: (body) =>
      apiFetch<ClientVisitConfirmation>(`/api/portal/client/visits/${visitId}/confirm`, {
        method: "POST",
        body: JSON.stringify(body),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["client-portal"] });
    },
  });
}
