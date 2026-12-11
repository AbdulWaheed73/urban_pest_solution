"use client";

import { useQuery } from "@tanstack/react-query";
import type { ClientDashboard, ClientSite } from "@/lib/portal/data/client-portal";
import type { ClientStaffGroup } from "@/lib/portal/schemas/assignments";
import { apiFetch } from "./use-list-query";

export function useClientDashboard() {
  return useQuery({
    queryKey: ["client-portal", "dashboard"],
    queryFn: () => apiFetch<ClientDashboard>("/api/portal/client/dashboard"),
  });
}

export function useClientSites() {
  return useQuery({
    queryKey: ["client-portal", "sites"],
    queryFn: () => apiFetch<ClientSite[]>("/api/portal/client/sites"),
  });
}

export function useClientStaff() {
  return useQuery({
    queryKey: ["client-portal", "staff"],
    queryFn: () => apiFetch<ClientStaffGroup[]>("/api/portal/client/staff"),
  });
}
