"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import type { LoginCredentials } from "@/lib/portal/schemas/contacts";
import type { EmployeeDetail, EmployeeFormValues, EmployeeStatus } from "@/lib/portal/schemas/employees";
import { apiFetch, useApiMutation, type ApiError } from "./use-list-query";

/** Refresh every cached employees list and detail, plus server components showing the employee. */
export function useInvalidateEmployees() {
  const queryClient = useQueryClient();
  const router = useRouter();
  return async (id?: string) => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["employees"] }),
      id ? queryClient.invalidateQueries({ queryKey: ["employee", id] }) : Promise.resolve(),
    ]);
    router.refresh();
  };
}

export function fetchEmployee(id: string): Promise<EmployeeDetail> {
  return apiFetch<EmployeeDetail>(`/api/portal/employees/${id}`);
}

export function useEmployee(id: string, initialData?: EmployeeDetail) {
  return useQuery<EmployeeDetail, ApiError>({
    queryKey: ["employee", id],
    queryFn: ({ signal }) => apiFetch<EmployeeDetail>(`/api/portal/employees/${id}`, { signal }),
    initialData,
  });
}

/** Create (no `id`) or PATCH (with `id`). Errors are left to the caller so field errors can be mapped. */
export function useSaveEmployee(id?: string) {
  const invalidate = useInvalidateEmployees();
  return useApiMutation<EmployeeDetail, EmployeeFormValues>({
    mutationFn: (values) =>
      id
        ? apiFetch<EmployeeDetail>(`/api/portal/employees/${id}`, { method: "PATCH", body: JSON.stringify(values) })
        : apiFetch<EmployeeDetail>("/api/portal/employees", { method: "POST", body: JSON.stringify(values) }),
    onSuccess: async (saved) => {
      toast.success(id ? "Employee updated" : "Employee created");
      await invalidate(saved.id);
    },
    onError: () => undefined,
  });
}

export function useSetEmployeeStatus() {
  const invalidate = useInvalidateEmployees();
  return useApiMutation<EmployeeDetail, { id: string; status: EmployeeStatus }>({
    mutationFn: ({ id, status }) =>
      apiFetch<EmployeeDetail>(`/api/portal/employees/${id}/status`, {
        method: "POST",
        body: JSON.stringify({ status }),
      }),
    onSuccess: async (employee) => {
      toast.success(employee.status === "active" ? "Employee activated" : "Employee deactivated");
      await invalidate(employee.id);
    },
  });
}

/** Creates the login (needs `email`) or resets the password; resolves with the one-time credentials. */
export function useCreateOrResetEmployeeLogin(id: string) {
  const invalidate = useInvalidateEmployees();
  return useApiMutation<LoginCredentials, { email?: string }>({
    mutationFn: (body) =>
      apiFetch<LoginCredentials>(`/api/portal/employees/${id}/login`, {
        method: "POST",
        body: JSON.stringify(body),
      }),
    onSuccess: async () => {
      await invalidate(id);
    },
    onError: () => undefined,
  });
}

export function useToggleEmployeeLogin(id: string) {
  const invalidate = useInvalidateEmployees();
  return useApiMutation<EmployeeDetail, boolean>({
    mutationFn: (active) =>
      apiFetch<EmployeeDetail>(`/api/portal/employees/${id}/login/deactivate`, {
        method: "POST",
        body: JSON.stringify({ active }),
      }),
    onSuccess: async (_e, active) => {
      toast.success(active ? "Login enabled" : "Login disabled");
      await invalidate(id);
    },
  });
}

export function useResetEmployeeDevice(id: string) {
  const invalidate = useInvalidateEmployees();
  return useApiMutation<EmployeeDetail, void>({
    mutationFn: () => apiFetch<EmployeeDetail>(`/api/portal/employees/${id}/device/reset`, { method: "POST" }),
    onSuccess: async () => {
      toast.success("Device reset. The next login will bind a new phone.");
      await invalidate(id);
    },
  });
}
