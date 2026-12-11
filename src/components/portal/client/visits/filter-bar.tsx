"use client";

import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { CLIENT_STATUS_FILTERS, formatMonth, shiftMonth } from "@/lib/portal/client-visits";

export function FilterBar({
  month,
  currentMonth,
  siteId,
  sites,
  status,
  onMonth,
  onSite,
  onStatus,
}: {
  month: string;
  currentMonth: string;
  siteId: string;
  sites: Array<{ id: string; name: string }>;
  /** Omit to hide the status filter (photos page). */
  status?: string;
  onMonth: (m: string) => void;
  onSite: (id: string) => void;
  onStatus?: (s: string) => void;
}) {
  const siteItems = [{ value: "all", label: "All sites" }, ...sites.map((s) => ({ value: s.id, label: s.name }))];
  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="flex items-center gap-1 rounded-lg border bg-card p-0.5">
        <Button type="button" variant="ghost" size="icon" aria-label="Previous month" onClick={() => onMonth(shiftMonth(month, -1))}>
          <ChevronLeftIcon />
        </Button>
        <span className="min-w-32 text-center text-sm font-medium" aria-live="polite">
          {formatMonth(month)}
        </span>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label="Next month"
          disabled={month >= currentMonth}
          onClick={() => onMonth(shiftMonth(month, 1))}
        >
          <ChevronRightIcon />
        </Button>
      </div>
      {sites.length > 1 && (
        <Select value={siteId || "all"} items={siteItems} onValueChange={(v) => onSite(String(v))}>
          <SelectTrigger aria-label="Filter by site" className="w-44 bg-card">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {siteItems.map((i) => (
              <SelectItem key={i.value} value={i.value}>
                {i.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      )}
      {status !== undefined && onStatus && (
        <Select value={status} items={CLIENT_STATUS_FILTERS as unknown as Array<{ value: string; label: string }>} onValueChange={(v) => onStatus(String(v))}>
          <SelectTrigger aria-label="Filter by confirmation" className="w-56 bg-card">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {CLIENT_STATUS_FILTERS.map((i) => (
              <SelectItem key={i.value} value={i.value}>
                {i.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      )}
    </div>
  );
}
