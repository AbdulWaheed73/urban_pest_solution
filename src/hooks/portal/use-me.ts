"use client";

import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import type { HistoryRow, TodayAssignment } from "@/lib/portal/data/visits";
import { apiFetch, useListQuery, type ApiError } from "./use-list-query";

export type { HistoryRow, TodayAssignment };

export interface TodayData {
  date: string;
  items: TodayAssignment[];
}

export interface MeStatus {
  deviceBound: boolean;
  deviceMatches: boolean;
  employee: { fullName: string; designation: string | null; photoKey: string | null };
  email: string;
}

export function useToday() {
  return useQuery<TodayData, ApiError>({
    queryKey: ["me", "today"],
    queryFn: ({ signal }) => apiFetch<TodayData>("/api/portal/me/today", { signal }),
    refetchOnWindowFocus: true,
    refetchInterval: 60_000,
  });
}

export function useMeStatus() {
  return useQuery<MeStatus, ApiError>({
    queryKey: ["me", "status"],
    queryFn: ({ signal }) => apiFetch<MeStatus>("/api/portal/me/status", { signal }),
    refetchOnWindowFocus: true,
  });
}

export function useHistory(page: number, pageSize = 20) {
  return useListQuery<HistoryRow>({
    key: "me-history",
    endpoint: "/api/portal/me/history",
    params: { page, pageSize },
  });
}

/** Ticking clock (ms). Pass enabled=false to avoid a timer when nothing is live. */
export function useNow(enabled: boolean, intervalMs = 1000): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!enabled) return;
    const tick = () => setNow(Date.now());
    tick();
    const id = setInterval(tick, intervalMs);
    return () => clearInterval(id);
  }, [enabled, intervalMs]);
  return now;
}
