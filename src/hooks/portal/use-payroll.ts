"use client";

import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import type {
  AdjustmentInput,
  AdjustmentView,
  PayrollDetail,
  PayrollFilter,
  PayrollHistoryResult,
  PayrollListResult,
  PeriodView,
} from "@/lib/portal/schemas/payroll";
import { apiFetch, useApiMutation, type ApiError } from "./use-list-query";

export function usePayrollList(params: {
  year: number;
  month: number;
  page: number;
  pageSize: number;
  q: string;
  status: PayrollFilter;
  sort: string;
}) {
  return useQuery<PayrollListResult, ApiError>({
    queryKey: ["payroll", "list", params],
    queryFn: ({ signal }) => {
      const sp = new URLSearchParams({
        year: String(params.year),
        month: String(params.month),
        page: String(params.page),
        pageSize: String(params.pageSize),
        status: params.status,
        sort: params.sort,
      });
      if (params.q) sp.set("q", params.q);
      return apiFetch<PayrollListResult>(`/api/portal/payroll?${sp.toString()}`, { signal });
    },
    placeholderData: keepPreviousData,
  });
}

export function usePayrollDetail(periodId: string | null) {
  return useQuery<PayrollDetail, ApiError>({
    queryKey: ["payroll", "detail", periodId],
    queryFn: ({ signal }) => apiFetch<PayrollDetail>(`/api/portal/payroll/${periodId}`, { signal }),
    enabled: !!periodId,
  });
}

export function useEmployeePayroll(employeeId: string, page: number, pageSize = 12) {
  return useQuery<PayrollHistoryResult, ApiError>({
    queryKey: ["payroll", "history", employeeId, page, pageSize],
    queryFn: ({ signal }) =>
      apiFetch<PayrollHistoryResult>(
        `/api/portal/employees/${employeeId}/payroll?page=${page}&pageSize=${pageSize}`,
        { signal },
      ),
    placeholderData: keepPreviousData,
  });
}

function useInvalidatePayroll() {
  const queryClient = useQueryClient();
  const router = useRouter();
  return async () => {
    await queryClient.invalidateQueries({ queryKey: ["payroll"] });
    router.refresh();
  };
}

export function useFinalizePeriod() {
  const invalidate = useInvalidatePayroll();
  return useApiMutation<{ period: PeriodView }, string>({
    mutationFn: (id) => apiFetch(`/api/portal/payroll/${id}/finalize`, { method: "POST" }),
    onSuccess: async () => {
      toast.success("Payroll finalized");
      await invalidate();
    },
  });
}

export function useReopenPeriod() {
  const invalidate = useInvalidatePayroll();
  return useApiMutation<{ period: PeriodView }, string>({
    mutationFn: (id) => apiFetch(`/api/portal/payroll/${id}/reopen`, { method: "POST" }),
    onSuccess: async () => {
      toast.success("Payroll reopened and recomputed");
      await invalidate();
    },
  });
}

export function useMarkPaid() {
  const invalidate = useInvalidatePayroll();
  return useApiMutation<{ period: PeriodView }, { id: string; note?: string }>({
    mutationFn: ({ id, note }) =>
      apiFetch(`/api/portal/payroll/${id}/paid`, { method: "POST", body: JSON.stringify(note ? { note } : {}) }),
    onSuccess: async () => {
      toast.success("Marked as paid");
      await invalidate();
    },
  });
}

/** Errors are left to the caller so the form can show them inline. */
export function useAddAdjustment(periodId: string) {
  const invalidate = useInvalidatePayroll();
  return useApiMutation<{ adjustment: AdjustmentView; period: PeriodView }, AdjustmentInput>({
    mutationFn: (body) =>
      apiFetch(`/api/portal/payroll/${periodId}/adjustments`, { method: "POST", body: JSON.stringify(body) }),
    onSuccess: async () => {
      toast.success("Adjustment added");
      await invalidate();
    },
  });
}

export function useDeleteAdjustment(periodId: string) {
  const invalidate = useInvalidatePayroll();
  return useApiMutation<{ period: PeriodView }, string>({
    mutationFn: (adjustmentId) =>
      apiFetch(`/api/portal/payroll/${periodId}/adjustments/${adjustmentId}`, { method: "DELETE" }),
    onSuccess: async () => {
      toast.success("Adjustment removed");
      await invalidate();
    },
  });
}

export function useRecomputePayroll() {
  const invalidate = useInvalidatePayroll();
  return useApiMutation<{ employees: number; drafts: number }, { year: number; month: number }>({
    mutationFn: ({ year, month }) =>
      apiFetch(`/api/portal/payroll/recompute?year=${year}&month=${month}`, { method: "POST" }),
    onSuccess: async (r) => {
      toast.success(`Recomputed ${r.drafts} draft${r.drafts === 1 ? "" : "s"}`);
      await invalidate();
    },
  });
}
