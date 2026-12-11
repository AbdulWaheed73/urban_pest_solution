"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import type { ClientDetail, ClientFormValues, ClientStatus } from "@/lib/portal/schemas/clients";
import { apiFetch, useApiMutation } from "./use-list-query";

/** Refresh every cached clients list and detail, plus server components showing the client. */
export function useInvalidateClients() {
  const queryClient = useQueryClient();
  const router = useRouter();
  return async (id?: string) => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["clients"] }),
      id ? queryClient.invalidateQueries({ queryKey: ["client", id] }) : Promise.resolve(),
    ]);
    router.refresh();
  };
}

export function fetchClient(id: string): Promise<ClientDetail> {
  return apiFetch<ClientDetail>(`/api/portal/clients/${id}`);
}

/** Create (no `id`) or PATCH (with `id`). Errors are left to the caller so field errors can be mapped. */
export function useSaveClient(id?: string) {
  const invalidate = useInvalidateClients();
  return useApiMutation<ClientDetail, ClientFormValues>({
    mutationFn: (values) =>
      id
        ? apiFetch<ClientDetail>(`/api/portal/clients/${id}`, { method: "PATCH", body: JSON.stringify(values) })
        : apiFetch<ClientDetail>("/api/portal/clients", { method: "POST", body: JSON.stringify(values) }),
    onSuccess: async (saved) => {
      toast.success(id ? "Client updated" : "Client created");
      await invalidate(saved.id);
    },
    // Replaced per call site (form maps `fields` onto inputs).
    onError: () => undefined,
  });
}

export function useSetClientStatus() {
  const invalidate = useInvalidateClients();
  return useApiMutation<ClientDetail, { id: string; status: ClientStatus }>({
    mutationFn: ({ id, status }) =>
      apiFetch<ClientDetail>(`/api/portal/clients/${id}/status`, {
        method: "POST",
        body: JSON.stringify({ status }),
      }),
    onSuccess: async (client) => {
      toast.success(client.status === "active" ? "Client activated" : "Client deactivated");
      await invalidate(client.id);
    },
  });
}
