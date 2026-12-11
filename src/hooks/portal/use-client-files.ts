"use client";

import { useQuery } from "@tanstack/react-query";
import type { ClientDocumentItem, ClientFinanceView } from "@/lib/portal/data/client-portal-files";
import type { TableState } from "./table-state";
import { apiFetch, useListQuery, type ApiError } from "./use-list-query";

export function useClientDocuments(table: Pick<TableState, "page" | "pageSize" | "q" | "sort">) {
  return useListQuery<ClientDocumentItem>({
    key: "client-documents",
    endpoint: "/api/portal/client/documents",
    params: { page: table.page, pageSize: table.pageSize, q: table.q, sort: table.sort },
  });
}

export function useClientFinanceView() {
  return useQuery<ClientFinanceView, ApiError>({
    queryKey: ["client-finance-view"],
    queryFn: ({ signal }) => apiFetch<ClientFinanceView>("/api/portal/client/finance", { signal }),
  });
}
