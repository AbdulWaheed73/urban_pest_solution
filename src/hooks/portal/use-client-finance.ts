"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import type {
  ClientFinance,
  PaymentFormValues,
  PaymentItem,
  ReceivablesSummary,
  ScheduleFormValues,
  ScheduleItem,
} from "@/lib/portal/schemas/finance";
import { apiFetch, useApiMutation, type ApiError } from "./use-list-query";

/** Refresh one client's finance data, the receivables list/summary, and server components. */
function useInvalidateFinance(clientId: string) {
  const queryClient = useQueryClient();
  const router = useRouter();
  return async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["client-finance", clientId] }),
      queryClient.invalidateQueries({ queryKey: ["receivables"] }),
      queryClient.invalidateQueries({ queryKey: ["receivables-summary"] }),
    ]);
    router.refresh();
  };
}

export function useClientFinance(clientId: string) {
  return useQuery<ClientFinance, ApiError>({
    queryKey: ["client-finance", clientId],
    queryFn: ({ signal }) => apiFetch<ClientFinance>(`/api/portal/clients/${clientId}/finance`, { signal }),
  });
}

export function useReceivablesSummary() {
  return useQuery<ReceivablesSummary, ApiError>({
    queryKey: ["receivables-summary"],
    queryFn: ({ signal }) => apiFetch<ReceivablesSummary>("/api/portal/finance/summary", { signal }),
  });
}

/** Create (no `id`) or PATCH (with `id`). Errors are left to the caller so field errors can be mapped. */
export function useSaveSchedule(clientId: string, id?: string) {
  const invalidate = useInvalidateFinance(clientId);
  return useApiMutation<ScheduleItem, ScheduleFormValues>({
    mutationFn: (values) =>
      id
        ? apiFetch<ScheduleItem>(`/api/portal/schedules/${id}`, { method: "PATCH", body: JSON.stringify(values) })
        : apiFetch<ScheduleItem>(`/api/portal/clients/${clientId}/schedules`, {
            method: "POST",
            body: JSON.stringify(values),
          }),
    onSuccess: async () => {
      toast.success(id ? "Schedule updated" : "Schedule added");
      await invalidate();
    },
    onError: () => undefined,
  });
}

export function useDeleteSchedule(clientId: string) {
  const invalidate = useInvalidateFinance(clientId);
  return useApiMutation<unknown, string>({
    mutationFn: (id) => apiFetch(`/api/portal/schedules/${id}`, { method: "DELETE" }),
    onSuccess: async () => {
      toast.success("Schedule deleted");
      await invalidate();
    },
  });
}

export function useSavePayment(clientId: string, id?: string) {
  const invalidate = useInvalidateFinance(clientId);
  return useApiMutation<PaymentItem, PaymentFormValues>({
    mutationFn: (values) =>
      id
        ? apiFetch<PaymentItem>(`/api/portal/payments/${id}`, { method: "PATCH", body: JSON.stringify(values) })
        : apiFetch<PaymentItem>(`/api/portal/clients/${clientId}/payments`, {
            method: "POST",
            body: JSON.stringify(values),
          }),
    onSuccess: async () => {
      toast.success(id ? "Payment updated" : "Payment recorded");
      await invalidate();
    },
    onError: () => undefined,
  });
}

export function useDeletePayment(clientId: string) {
  const invalidate = useInvalidateFinance(clientId);
  return useApiMutation<unknown, string>({
    mutationFn: (id) => apiFetch(`/api/portal/payments/${id}`, { method: "DELETE" }),
    onSuccess: async () => {
      toast.success("Payment deleted");
      await invalidate();
    },
  });
}
