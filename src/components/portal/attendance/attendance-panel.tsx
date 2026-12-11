"use client";

import * as React from "react";
import { RefreshCwIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { ConfirmDialog } from "@/components/portal/confirm-dialog";
import { useMonthGrid, useRecomputeMonth } from "@/hooks/portal/use-attendance";
import { mondayOffset } from "@/lib/portal/attendance-grid";
import { todayPk } from "@/lib/portal/dates";
import type { DayView } from "@/lib/portal/schemas/attendance";
import { cn } from "@/lib/utils";
import { AttendanceLegend, STATUS_META, STATUS_ORDER, StatusChip, UNMARKED_CHIP } from "./attendance-status";
import { DayOverrideDialog, type OverrideTarget } from "./day-override-dialog";
import { MonthNavigator, monthLabel } from "./month-navigator";

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export function AttendancePanelSkeleton() {
  return (
    <Card className="space-y-4 p-4 md:p-6" aria-busy="true">
      <div className="flex items-center justify-between">
        <Skeleton className="h-8 w-52" />
        <Skeleton className="h-8 w-36" />
      </div>
      <div className="grid grid-cols-7 gap-1.5">
        {Array.from({ length: 35 }, (_, i) => (
          <Skeleton key={i} className="h-16 rounded-lg" />
        ))}
      </div>
    </Card>
  );
}

function dayTitle(d: DayView): string {
  const parts = [d.date];
  if (d.holiday) parts.push(d.holiday);
  if (d.status) parts.push(`${STATUS_META[d.status].label} (${d.source})`);
  if (d.note) parts.push(d.note);
  return parts.join(" - ");
}

export function AttendancePanel({ employeeId }: { employeeId: string }) {
  const today = todayPk();
  const [ym, setYm] = React.useState({ year: Number(today.slice(0, 4)), month: Number(today.slice(5, 7)) });
  const [target, setTarget] = React.useState<OverrideTarget | null>(null);
  const [confirmRecompute, setConfirmRecompute] = React.useState(false);
  const grid = useMonthGrid(employeeId, ym.year, ym.month);
  const recompute = useRecomputeMonth(employeeId);

  if (grid.isPending) return <AttendancePanelSkeleton />;
  if (grid.isError || !grid.data) {
    return (
      <Card className="flex flex-col items-start gap-3 p-4 md:p-6">
        <p className="text-sm text-destructive">{grid.error?.message ?? "Could not load attendance"}</p>
        <Button variant="outline" onClick={() => void grid.refetch()}>
          Retry
        </Button>
      </Card>
    );
  }

  const data = grid.data;
  const offset = mondayOffset(ym.year, ym.month);

  return (
    <Card className="space-y-4 p-4 md:p-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <MonthNavigator year={ym.year} month={ym.month} onChange={setYm} />
        <Button type="button" variant="outline" onClick={() => setConfirmRecompute(true)}>
          <RefreshCwIcon data-icon="inline-start" />
          Recompute month
        </Button>
      </div>

      <dl className="grid grid-cols-2 gap-2 sm:grid-cols-5">
        {STATUS_ORDER.map((s) => (
          <div key={s} className="rounded-lg border px-3 py-2">
            <dt className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <StatusChip status={s}>{STATUS_META[s].code}</StatusChip>
              {STATUS_META[s].label}
            </dt>
            <dd className="mt-1 text-xl font-semibold tabular-nums">{data.totals[s]}</dd>
          </div>
        ))}
      </dl>
      {data.totals.unmarked > 0 && (
        <p className="text-xs text-muted-foreground">
          {data.totals.unmarked} past {data.totals.unmarked === 1 ? "day has" : "days have"} no status yet. Use
          Recompute month to derive them.
        </p>
      )}

      <div className={cn("transition-opacity", grid.isFetching && "opacity-60")}>
        <div className="grid grid-cols-7 gap-1 sm:gap-1.5" role="grid" aria-label={`Attendance for ${monthLabel(ym.year, ym.month)}`}>
          {WEEKDAYS.map((w, i) => (
            <div
              key={w}
              role="columnheader"
              className={cn("pb-1 text-center text-xs font-medium text-muted-foreground", i === 6 && "opacity-60")}
            >
              {w}
            </div>
          ))}
          {Array.from({ length: offset }, (_, i) => (
            <div key={`pad-${i}`} aria-hidden />
          ))}
          {data.days.map((d) => {
            const clickable = d.inEmployment && !d.future;
            const sunday = d.weekday === 0;
            return (
              <button
                key={d.date}
                type="button"
                role="gridcell"
                disabled={!clickable}
                title={dayTitle(d)}
                aria-label={`${d.date}: ${d.status ? STATUS_META[d.status].label : "unmarked"}`}
                onClick={() =>
                  setTarget({
                    employeeId,
                    date: d.date,
                    status: d.status,
                    source: d.source,
                    note: d.note,
                    holiday: d.holiday,
                  })
                }
                className={cn(
                  "relative flex min-h-14 flex-col items-start justify-between rounded-lg border p-1.5 text-left transition-colors sm:min-h-16 sm:p-2",
                  clickable ? "hover:border-primary hover:bg-accent focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none" : "cursor-not-allowed opacity-40",
                  sunday && "bg-muted/50",
                  d.date === data.today && "ring-2 ring-primary",
                )}
              >
                <span className={cn("text-xs font-medium tabular-nums", sunday && "text-muted-foreground")}>
                  {Number(d.date.slice(8))}
                </span>
                {d.inEmployment && !d.future ? (
                  <StatusChip status={d.status} className={cn(!d.status && UNMARKED_CHIP)}>
                    <span className="sm:hidden">{d.status ? STATUS_META[d.status].code : "-"}</span>
                    <span className="hidden sm:inline">{d.status ? STATUS_META[d.status].label : "-"}</span>
                  </StatusChip>
                ) : (
                  <span className="h-5" />
                )}
                {d.source === "manual" && (
                  <span
                    className="absolute top-1 right-1 size-2 rounded-full bg-foreground"
                    aria-label="Manual override"
                    title="Manual override"
                  />
                )}
              </button>
            );
          })}
        </div>
      </div>

      <AttendanceLegend />

      <DayOverrideDialog target={target} onClose={() => setTarget(null)} />
      <ConfirmDialog
        open={confirmRecompute}
        onOpenChange={setConfirmRecompute}
        title={`Recompute ${monthLabel(ym.year, ym.month)}?`}
        description="Automatic days are re-derived from visits, Sundays and holidays. Manual overrides are kept."
        confirmLabel="Recompute"
        onConfirm={async () => {
          await recompute.mutateAsync(ym);
        }}
      />
    </Card>
  );
}
