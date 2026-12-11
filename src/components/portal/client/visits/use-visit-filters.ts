"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback } from "react";
import { monthRange } from "@/lib/portal/client-visits";

/** URL-backed month + site (+ status) filters shared by the visits and photos pages. */
export function useVisitFilters(today: string) {
  const router = useRouter();
  const pathname = usePathname();
  const sp = useSearchParams();
  const range = monthRange(sp.get("month"), today);
  const siteId = sp.get("site") ?? "";
  const status = sp.get("status") ?? "all";

  const setParam = useCallback(
    (key: string, value: string | null) => {
      const next = new URLSearchParams(sp.toString());
      if (value === null || value === "" || value === "all") next.delete(key);
      else next.set(key, value);
      const qs = next.toString();
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    },
    [router, pathname, sp],
  );

  return { range, siteId, status, setParam };
}
