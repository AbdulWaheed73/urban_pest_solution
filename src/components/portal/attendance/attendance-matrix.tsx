"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { CalendarCheckIcon, ChevronLeftIcon, ChevronRightIcon, SearchIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { EmptyState } from "@/components/portal/empty-state";
import { PageHeader } from "@/components/portal/page-header";
import { TableSkeleton } from "@/components/portal/skeletons";
import { EmployeeAvatar } from "@/components/portal/employees/employee-avatar";
import { useAttendanceMatrix } from "@/hooks/portal/use-attendance";
import { useTableState } from "@/hooks/portal/use-table-state";
import { todayPk } from "@/lib/portal/dates";
import type { DayStatus } from "@/lib/portal/money";
import type { MatrixCell, MatrixRow, MatrixStatus } from "@/lib/portal/schemas/attendance";
import { cn } from "@/lib/utils";
import { AttendanceLegend, STATUS_META, STATUS_ORDER, StatusChip } from "./attendance-status";
import { DayOverrideDialog, type OverrideTarget } from "./day-override-dialog";
import { MonthNavigator } from "./month-navigator";

const PAGE_SIZE = 20;
const STATUS_ITEMS = [
  { value: "active", label: "Active employees" },
  { value: "inactive", label: "Inactive employees" },
  { value: "all", label: "All employees" },
];

const CODE_TO_STATUS: Record<string, DayStatus | null> = {
  P: "present",
  A: "absent",
  L: "leave",
  O: "off",
  H: "holiday",
  "-": null,
};

function parseStatus(v: string | null): MatrixStatus {
  return v === "inactive" || v === "all" ? v : "active";
}

function codeClass(code: MatrixCell["code"]): string {
  const s = CODE_TO_STATUS[code];
  return s ? STATUS_META[s].chip : "text-muted-foreground/60";
}

export function AttendanceMatrix() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const table = useTableState();
  const today = todayPk();
  const year = Number(searchParams.get("year")) || Number(today.slice(0, 4));
  const monthRaw = Number(searchParams.get("month"));
  const month = monthRaw >= 1 && monthRaw <= 12 ? monthRaw : Number(today.slice(5, 7));
  const status = parseStatus(searchParams.get("status"));
  const [target, setTarget] = React.useState<OverrideTarget | null>(null);

  const query = useAttendanceMatrix({ year, month, page: table.page, pageSize: PAGE_SIZE, q: table.q, status });

  function patchParams(patch: Record<string, string | null>) {
    const sp = new URLSearchParams(window.location.search);
    for (const [k, v] of Object.entries(patch)) {
      if (v === null) sp.delete(k);
      else sp.set(k, v);
    }
    sp.delete("page");
    const qs = sp.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  }

  const data = query.data;
  const totalPages = data ? Math.max(1, Math.ceil(data.total / PAGE_SIZE)) : 1;

  function openCell(row: MatrixRow, dayIdx: number) {
    if (!data) return;
    const cell = row.cells[dayIdx];
    const day = data.days[dayIdx];
    setTarget({
      employeeId: row.employee.id,
      employeeName: row.employee.fullName,
      date: day.date,
      status: CODE_TO_STATUS[cell.code],
      source: cell.manual ? "manual" : cell.code === "-" ? null : "auto",
      note: cell.note,
      holiday: day.holiday,
    });
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Attendance"
        description="Monday to Saturday working week. Sunday is a paid day off."
        actions={<MonthNavigator year={year} month={month} onChange={(n) => patchParams({ year: String(n.year), month: String(n.month) })} />}
      />

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <div className="relative sm:w-72">
          <SearchIcon className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input
            aria-label="Search employees"
            placeholder="Search name, phone or designation"
            className="pl-8"
            value={table.searchInput}
            onChange={(e) => table.setQ(e.target.value)}
          />
        </div>
        <Select
          value={status}
          items={STATUS_ITEMS}
          onValueChange={(v) => patchParams({ status: parseStatus(v as string | null) === "active" ? null : (v as string) })}
        >
          <SelectTrigger aria-label="Filter by employee status" className="w-full sm:w-48">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {STATUS_ITEMS.map((i) => (
              <SelectItem key={i.value} value={i.value}>
                {i.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {query.isPending ? (
        <TableSkeleton rows={8} cols={8} />
      ) : query.isError || !data ? (
        <Card className="flex flex-col items-start gap-3 p-4 md:p-6">
          <p className="text-sm text-destructive">{query.error?.message ?? "Could not load attendance"}</p>
          <Button variant="outline" onClick={() => void query.refetch()}>
            Retry
          </Button>
        </Card>
      ) : data.items.length === 0 ? (
        <EmptyState
          icon={<CalendarCheckIcon />}
          title="No employees found"
          description={table.q ? "Try a different search." : "No employees were employed in this month."}
        />
      ) : (
        <div className={cn("space-y-4 transition-opacity", query.isFetching && "opacity-60")}>
          {/* Desktop / tablet matrix */}
          {/* w-0 + min-w-full: the wide table must not widen the (min-width: auto) flex ancestors; it scrolls inside the card. */}
          <div className="hidden w-0 min-w-full md:block">
          <Card className="gap-0 overflow-hidden p-0">
            <div className="overflow-x-auto">
              <table className="w-max min-w-full border-separate border-spacing-0 text-xs">
                <thead>
                  <tr>
                    <th className="sticky left-0 z-20 min-w-52 border-b bg-card p-2 text-left text-sm font-medium">Employee</th>
                    {data.days.map((d) => (
                      <th
                        key={d.date}
                        title={d.holiday ?? d.date}
                        className={cn(
                          "w-8 min-w-8 border-b p-1 text-center font-medium",
                          d.weekday === 0 && "bg-muted/60 text-muted-foreground",
                          d.holiday && "bg-muted text-foreground",
                          d.date === data.today && "border-x-2 border-t-2 border-t-primary border-x-primary bg-primary/5",
                        )}
                      >
                        <div className="tabular-nums">{Number(d.date.slice(8))}</div>
                        <div className="text-[10px] font-normal text-muted-foreground">{"SMTWTFS"[d.weekday]}</div>
                      </th>
                    ))}
                    {STATUS_ORDER.map((s) => (
                      <th key={s} className="min-w-10 border-b border-l p-1 text-center font-medium first:border-l-0" title={STATUS_META[s].label}>
                        {STATUS_META[s].code}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {data.items.map((row) => (
                    <tr key={row.employee.id}>
                      <th scope="row" className="sticky left-0 z-10 border-b bg-card p-2 text-left font-normal">
                        <Link href={`/admin/employees/${row.employee.id}?tab=attendance`} className="flex items-center gap-2 hover:underline">
                          <EmployeeAvatar employee={row.employee} className="size-7" />
                          <span className="min-w-0">
                            <span className="block truncate text-sm font-medium">{row.employee.fullName}</span>
                            {row.employee.designation && (
                              <span className="block truncate text-[11px] text-muted-foreground">{row.employee.designation}</span>
                            )}
                          </span>
                        </Link>
                      </th>
                      {row.cells.map((cell, i) => {
                        const day = data.days[i];
                        return (
                          <td
                            key={day.date}
                            className={cn(
                              "border-b p-0.5 text-center",
                              day.weekday === 0 && "bg-muted/60",
                              day.holiday && "bg-muted",
                              day.date === data.today && "border-x-2 border-x-primary bg-primary/5",
                            )}
                          >
                            <button
                              type="button"
                              disabled={!cell.editable}
                              aria-label={`${row.employee.fullName}, ${day.date}: ${cell.code}`}
                              title={cell.note ? `${day.date}: ${cell.note}` : day.date}
                              onClick={() => openCell(row, i)}
                              className={cn(
                                "relative inline-flex size-7 items-center justify-center rounded-md text-[11px] font-medium focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
                                codeClass(cell.code),
                                cell.editable ? "hover:ring-2 hover:ring-primary/60" : "cursor-default",
                              )}
                            >
                              {cell.code}
                              {cell.manual && (
                                <span className="absolute top-0.5 right-0.5 size-1.5 rounded-full bg-foreground" aria-hidden />
                              )}
                            </button>
                          </td>
                        );
                      })}
                      {STATUS_ORDER.map((s) => (
                        <td key={s} className="border-b border-l p-1 text-center tabular-nums first:border-l-0">
                          {row.totals[s]}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
          </div>

          {/* Mobile list */}
          <div className="space-y-3 md:hidden">
            {data.items.map((row) => (
              <Card key={row.employee.id} className="space-y-3 p-4">
                <div className="flex items-center gap-3">
                  <EmployeeAvatar employee={row.employee} />
                  <div className="min-w-0">
                    <p className="truncate font-medium">{row.employee.fullName}</p>
                    {row.employee.designation && (
                      <p className="truncate text-xs text-muted-foreground">{row.employee.designation}</p>
                    )}
                  </div>
                </div>
                <dl className="grid grid-cols-5 gap-1.5 text-center">
                  {STATUS_ORDER.map((s) => (
                    <div key={s} className="rounded-lg border px-1 py-1.5">
                      <dt className="flex justify-center">
                        <StatusChip status={s}>{STATUS_META[s].code}</StatusChip>
                      </dt>
                      <dd className="mt-1 text-lg font-semibold tabular-nums">{row.totals[s]}</dd>
                      <span className="sr-only">{STATUS_META[s].label}</span>
                    </div>
                  ))}
                </dl>
                <Button
                  variant="outline"
                  className="w-full"
                  render={<Link href={`/admin/employees/${row.employee.id}?tab=attendance`} />}
                >
                  Open attendance
                </Button>
              </Card>
            ))}
          </div>

          <AttendanceLegend className="hidden md:flex" />

          <div className="flex items-center justify-between gap-3 text-sm text-muted-foreground">
            <span>
              {data.total} {data.total === 1 ? "employee" : "employees"} - page {data.page} of {totalPages}
            </span>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" disabled={table.page <= 1} onClick={() => table.setPage(table.page - 1)}>
                <ChevronLeftIcon data-icon="inline-start" />
                Previous
              </Button>
              <Button variant="outline" size="sm" disabled={table.page >= totalPages} onClick={() => table.setPage(table.page + 1)}>
                Next
                <ChevronRightIcon data-icon="inline-end" />
              </Button>
            </div>
          </div>
        </div>
      )}

      <DayOverrideDialog target={target} onClose={() => setTarget(null)} />
    </div>
  );
}
