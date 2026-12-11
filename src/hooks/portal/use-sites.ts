"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import type { SiteDetail, SiteFormValues, SiteListItem } from "@/lib/portal/schemas/sites";
import { apiFetch, useApiMutation, type ApiError } from "./use-list-query";

export function useSites(clientId: string) {
  return useQuery<SiteListItem[], ApiError>({
    queryKey: ["sites", clientId],
    queryFn: ({ signal }) => apiFetch<SiteListItem[]>(`/api/portal/clients/${clientId}/sites`, { signal }),
  });
}

/** Refresh the client's sites list, the sticker page (server component) and anything else showing sites. */
export function useInvalidateSites() {
  const queryClient = useQueryClient();
  const router = useRouter();
  return async (clientId: string) => {
    await queryClient.invalidateQueries({ queryKey: ["sites", clientId] });
    router.refresh();
  };
}

/** Create (no `siteId`) or PATCH (with `siteId`). Errors are left to the caller so field errors can be mapped. */
export function useSaveSite(clientId: string, siteId?: string) {
  const invalidate = useInvalidateSites();
  return useApiMutation<SiteDetail, SiteFormValues>({
    mutationFn: (values) =>
      siteId
        ? apiFetch<SiteDetail>(`/api/portal/sites/${siteId}`, { method: "PATCH", body: JSON.stringify(values) })
        : apiFetch<SiteDetail>(`/api/portal/clients/${clientId}/sites`, {
            method: "POST",
            body: JSON.stringify(values),
          }),
    onSuccess: async () => {
      toast.success(siteId ? "Site updated" : "Site created");
      await invalidate(clientId);
    },
    onError: () => undefined,
  });
}

export function useSetSiteStatus(clientId: string) {
  const invalidate = useInvalidateSites();
  return useApiMutation<SiteDetail, { id: string; isActive: boolean }>({
    mutationFn: ({ id, isActive }) =>
      apiFetch<SiteDetail>(`/api/portal/sites/${id}/status`, {
        method: "POST",
        body: JSON.stringify({ isActive }),
      }),
    onSuccess: async (site) => {
      toast.success(site.isActive ? "Site activated" : "Site deactivated");
      await invalidate(clientId);
    },
  });
}

export function useRegenerateSiteQr(clientId: string) {
  const invalidate = useInvalidateSites();
  return useApiMutation<SiteDetail, string>({
    mutationFn: (siteId) => apiFetch<SiteDetail>(`/api/portal/sites/${siteId}/qr/regenerate`, { method: "POST" }),
    onSuccess: async (site) => {
      toast.success(`Sticker regenerated (version ${site.qrVersion})`);
      await invalidate(clientId);
    },
  });
}
