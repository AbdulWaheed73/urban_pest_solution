"use client";

import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import type {
  AssignmentFormValues,
  AssignmentRow,
  AssignmentSummary,
  AssignmentUpdateValues,
  SiteOption,
} from "@/lib/portal/schemas/assignments";
import type { EmployeeDetail, EmployeeListItem } from "@/lib/portal/schemas/employees";
import { apiFetch, buildListQuery, useApiMutation, type ApiError, type ListResult } from "./use-list-query";

export type AssignmentScope = { employeeId: string } | { clientId: string };

function scopeUrl(scope: AssignmentScope): string {
  return "employeeId" in scope
    ? `/api/portal/employees/${scope.employeeId}/assignments`
    : `/api/portal/clients/${scope.clientId}/assignments`;
}

/** All assignments (every status, newest first) for an employee or a client's sites. */
export function useScopedAssignments(scope: AssignmentScope) {
  return useQuery<AssignmentRow[], ApiError>({
    queryKey: ["assignments", "scope", scope],
    queryFn: ({ signal }) => apiFetch<AssignmentRow[]>(scopeUrl(scope), { signal }),
  });
}

export function useAssignmentSummary(date: string) {
  return useQuery<AssignmentSummary, ApiError>({
    queryKey: ["assignments-summary", date],
    queryFn: ({ signal }) =>
      apiFetch<AssignmentSummary>(`/api/portal/assignments/summary?${buildListQuery({ page: 1, pageSize: 1, date })}`, {
        signal,
      }),
    placeholderData: keepPreviousData,
  });
}

/** Refresh every assignments list/panel/summary, site assignment counts and server components. */
export function useInvalidateAssignments() {
  const queryClient = useQueryClient();
  const router = useRouter();
  return async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["assignments"] }),
      queryClient.invalidateQueries({ queryKey: ["assignments-summary"] }),
      queryClient.invalidateQueries({ queryKey: ["sites"] }),
    ]);
    router.refresh();
  };
}

/** Create (no `id`) or PATCH (with `id`). Errors are left to the caller so field errors can be mapped. */
export function useSaveAssignment(id?: string) {
  const invalidate = useInvalidateAssignments();
  return useApiMutation<AssignmentRow, AssignmentFormValues | AssignmentUpdateValues>({
    mutationFn: (values) =>
      id
        ? apiFetch<AssignmentRow>(`/api/portal/assignments/${id}`, { method: "PATCH", body: JSON.stringify(values) })
        : apiFetch<AssignmentRow>("/api/portal/assignments", { method: "POST", body: JSON.stringify(values) }),
    onSuccess: async () => {
      toast.success(id ? "Assignment updated" : "Assignment created");
      await invalidate();
    },
    onError: () => undefined,
  });
}

export function useEndAssignment() {
  const invalidate = useInvalidateAssignments();
  return useApiMutation<AssignmentRow, { id: string; endDate?: string }>({
    mutationFn: ({ id, endDate }) =>
      apiFetch<AssignmentRow>(`/api/portal/assignments/${id}/end`, {
        method: "POST",
        body: JSON.stringify(endDate ? { endDate } : {}),
      }),
    onSuccess: async () => {
      toast.success("Assignment ended");
      await invalidate();
    },
  });
}

export function useSetAssignmentActive() {
  const invalidate = useInvalidateAssignments();
  return useApiMutation<AssignmentRow, { id: string; isActive: boolean }>({
    mutationFn: ({ id, isActive }) =>
      apiFetch<AssignmentRow>(`/api/portal/assignments/${id}/status`, {
        method: "POST",
        body: JSON.stringify({ isActive }),
      }),
    onSuccess: async (row) => {
      toast.success(row.isActive ? "Assignment enabled" : "Assignment disabled");
      await invalidate();
    },
  });
}

export function useDeleteAssignment() {
  const invalidate = useInvalidateAssignments();
  return useApiMutation<{ ok: true }, string>({
    mutationFn: (id) => apiFetch<{ ok: true }>(`/api/portal/assignments/${id}`, { method: "DELETE" }),
    onSuccess: async () => {
      toast.success("Assignment deleted");
      await invalidate();
    },
  });
}

/** Active employees matching `q` (picker data). */
export function useEmployeeOptions(q: string, enabled: boolean) {
  return useQuery<EmployeeListItem[], ApiError>({
    queryKey: ["employee-options", q],
    queryFn: async ({ signal }) => {
      const res = await apiFetch<ListResult<EmployeeListItem>>(
        `/api/portal/employees?${buildListQuery({ page: 1, pageSize: 20, q, status: "active", sort: "fullName" })}`,
        { signal },
      );
      return res.items;
    },
    enabled,
    placeholderData: keepPreviousData,
  });
}

/** Active sites matching `q`, optionally scoped to one client (picker data). */
export function useSiteOptions(q: string, clientId: string | undefined, enabled: boolean, siteId?: string) {
  return useQuery<SiteOption[], ApiError>({
    queryKey: ["site-options", q, clientId ?? null, siteId ?? null],
    queryFn: ({ signal }) =>
      apiFetch<SiteOption[]>(
        `/api/portal/assignments/site-options?${buildListQuery({ page: 1, pageSize: 1, q, clientId, siteId })}`,
        { signal },
      ),
    enabled,
    placeholderData: keepPreviousData,
  });
}

/** One employee by id for a locked picker; disabled until an id is given. */
export function useLockedEmployee(id: string | undefined, enabled: boolean) {
  return useQuery<EmployeeDetail, ApiError>({
    queryKey: ["employee", id],
    queryFn: ({ signal }) => apiFetch<EmployeeDetail>(`/api/portal/employees/${id}`, { signal }),
    enabled: enabled && !!id,
  });
}
