"use client";

import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import type { DeriveCounts } from "@/lib/portal/data/attendance";
import type {
  HolidayRow,
  MatrixResult,
  MatrixStatus,
  MonthGrid,
  SetDayInput,
} from "@/lib/portal/schemas/attendance";
import { apiFetch, useApiMutation, type ApiError } from "./use-list-query";

export function useMonthGrid(employeeId: string, year: number, month: number) {
  return useQuery<MonthGrid, ApiError>({
    queryKey: ["attendance", "grid", employeeId, year, month],
    queryFn: ({ signal }) =>
      apiFetch<MonthGrid>(`/api/portal/employees/${employeeId}/attendance?year=${year}&month=${month}`, { signal }),
    placeholderData: keepPreviousData,
  });
}

export function useAttendanceMatrix(params: {
  year: number;
  month: number;
  page: number;
  pageSize: number;
  q: string;
  status: MatrixStatus;
}) {
  return useQuery<MatrixResult, ApiError>({
    queryKey: ["attendance", "matrix", params],
    queryFn: ({ signal }) => {
      const sp = new URLSearchParams({
        year: String(params.year),
        month: String(params.month),
        page: String(params.page),
        pageSize: String(params.pageSize),
        status: params.status,
      });
      if (params.q) sp.set("q", params.q);
      return apiFetch<MatrixResult>(`/api/portal/attendance?${sp.toString()}`, { signal });
    },
    placeholderData: keepPreviousData,
  });
}

/** Attendance changes also move payroll figures, so refresh both caches plus server components. */
function useInvalidateAttendance() {
  const queryClient = useQueryClient();
  const router = useRouter();
  return async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["attendance"] }),
      queryClient.invalidateQueries({ queryKey: ["payroll"] }),
    ]);
    router.refresh();
  };
}

export function useSetDay(employeeId: string) {
  const invalidate = useInvalidateAttendance();
  return useApiMutation<unknown, { date: string } & SetDayInput>({
    mutationFn: ({ date, ...body }) =>
      apiFetch(`/api/portal/employees/${employeeId}/attendance/${date}`, {
        method: "PUT",
        body: JSON.stringify(body),
      }),
    onSuccess: async () => {
      toast.success("Override saved");
      await invalidate();
    },
  });
}

export function useClearDay(employeeId: string) {
  const invalidate = useInvalidateAttendance();
  return useApiMutation<unknown, { date: string }>({
    mutationFn: ({ date }) =>
      apiFetch(`/api/portal/employees/${employeeId}/attendance/${date}`, { method: "DELETE" }),
    onSuccess: async () => {
      toast.success("Override cleared");
      await invalidate();
    },
  });
}

export function useRecomputeMonth(employeeId: string) {
  const invalidate = useInvalidateAttendance();
  return useApiMutation<DeriveCounts, { year: number; month: number }>({
    mutationFn: ({ year, month }) =>
      apiFetch<DeriveCounts>(`/api/portal/employees/${employeeId}/attendance/recompute?year=${year}&month=${month}`, {
        method: "POST",
      }),
    onSuccess: async (c) => {
      toast.success(`Recomputed: ${c.inserted} added, ${c.updated} changed, ${c.unchanged} unchanged`);
      await invalidate();
    },
  });
}

export function useHolidays(year: number) {
  return useQuery<{ year: number; items: HolidayRow[] }, ApiError>({
    queryKey: ["holidays", year],
    queryFn: ({ signal }) => apiFetch(`/api/portal/holidays?year=${year}`, { signal }),
    placeholderData: keepPreviousData,
  });
}

export function useSaveHoliday() {
  const queryClient = useQueryClient();
  const invalidate = useInvalidateAttendance();
  return useApiMutation<unknown, HolidayRow>({
    mutationFn: (body) => apiFetch("/api/portal/holidays", { method: "POST", body: JSON.stringify(body) }),
    onSuccess: async () => {
      toast.success("Holiday saved. Attendance for that date was re-derived.");
      await Promise.all([queryClient.invalidateQueries({ queryKey: ["holidays"] }), invalidate()]);
    },
    onError: () => undefined,
  });
}

export function useDeleteHoliday() {
  const queryClient = useQueryClient();
  const invalidate = useInvalidateAttendance();
  return useApiMutation<unknown, string>({
    mutationFn: (date) => apiFetch(`/api/portal/holidays/${date}`, { method: "DELETE" }),
    onSuccess: async () => {
      toast.success("Holiday removed");
      await Promise.all([queryClient.invalidateQueries({ queryKey: ["holidays"] }), invalidate()]);
    },
  });
}
