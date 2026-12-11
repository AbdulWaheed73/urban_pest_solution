"use client";

import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { todayPk } from "@/lib/portal/dates";

const MONTH_FMT = new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });

export function monthLabel(year: number, month: number): string {
  return MONTH_FMT.format(new Date(Date.UTC(year, month - 1, 1)));
}

export function shiftMonth(year: number, month: number, delta: number): { year: number; month: number } {
  const idx = year * 12 + (month - 1) + delta;
  return { year: Math.floor(idx / 12), month: (idx % 12) + 1 };
}

/** ‹ Month Year › with a "Today" shortcut. Navigation past the current month is disabled. */
export function MonthNavigator({
  year,
  month,
  onChange,
}: {
  year: number;
  month: number;
  onChange: (next: { year: number; month: number }) => void;
}) {
  const today = todayPk();
  const cy = Number(today.slice(0, 4));
  const cm = Number(today.slice(5, 7));
  const atCurrent = year === cy && month === cm;
  const atOrAfter = year * 12 + month >= cy * 12 + cm;
  return (
    <div className="flex items-center gap-1">
      <Button
        type="button"
        variant="outline"
        size="icon"
        aria-label="Previous month"
        onClick={() => onChange(shiftMonth(year, month, -1))}
      >
        <ChevronLeftIcon />
      </Button>
      <span className="min-w-36 text-center text-sm font-medium" aria-live="polite">
        {monthLabel(year, month)}
      </span>
      <Button
        type="button"
        variant="outline"
        size="icon"
        aria-label="Next month"
        disabled={atOrAfter}
        onClick={() => onChange(shiftMonth(year, month, 1))}
      >
        <ChevronRightIcon />
      </Button>
      {!atCurrent && (
        <Button type="button" variant="ghost" size="sm" onClick={() => onChange({ year: cy, month: cm })}>
          Today
        </Button>
      )}
    </div>
  );
}
