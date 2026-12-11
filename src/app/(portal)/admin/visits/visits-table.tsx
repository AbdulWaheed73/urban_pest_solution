"use client";

import * as React from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ArrowRightIcon, ClipboardCheckIcon, FlagIcon, ListChecksIcon, MessageSquareWarningIcon, XCircleIcon } from "lucide-react";
import { DataTable, PageHeader, StatCard, type PortalColumnDef } from "@/components/portal";
import { EmployeeAvatar } from "@/components/portal/employees/employee-avatar";
import { ConfirmationIcon, ReasonChips, VerificationBadge } from "@/components/portal/visits/visit-status";
import { formatTimeRange } from "@/components/portal/visits/visit-format";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useListQuery } from "@/hooks/portal/use-list-query";
import { useTableState } from "@/hooks/portal/use-table-state";
import { useVisitsSummary } from "@/hooks/portal/use-visits";
import { todayPk } from "@/lib/portal/dates";
import type { VisitAdminRow } from "@/lib/portal/data/visits-admin";
import { formatDate, formatDuration } from "@/lib/portal/format";
import {
  parseVerificationFilter,
  parseVisitStatusFilter,
  resolveDateRange,
  type VerificationFilter,
  type VisitStatusFilter,
} from "@/lib/portal/visits-query";

const VERIFICATION_ITEMS = [
  { value: "all", label: "All results" },
  { value: "flagged", label: "Flagged" },
  { value: "rejected", label: "Rejected" },
  { value: "verified", label: "Verified" },
];

const STATUS_ITEMS = [
  { value: "all", label: "All visits" },
  { value: "open", label: "In progress" },
  { value: "closed", label: "Completed" },
  { value: "auto_closed", label: "Auto-closed" },
];

function EmployeeCell({ row }: { row: VisitAdminRow }) {
  return (
    <div className="flex min-w-0 items-center gap-3">
      <EmployeeAvatar employee={row.employee} />
      <span className="truncate font-medium">{row.employee.fullName}</span>
    </div>
  );
}

function PlaceCell({ row }: { row: VisitAdminRow }) {
  return (
    <div className="min-w-0">
      <p className="truncate font-medium">{row.client.name}</p>
      <p className="truncate text-xs text-muted-foreground">{row.site.name}</p>
    </div>
  );
}

function TimesCell({ row }: { row: VisitAdminRow }) {
  if (row.checkInAt === null) return <span className="text-muted-foreground">—</span>;
  const [a, b] = formatTimeRange(row.checkInAt, row.checkOutAt, row.status === "open").split(" → ");
  return (
    <span className="inline-flex items-center gap-1.5 tabular-nums">
      {a}
      {b && (
        <>
          <ArrowRightIcon className="size-3 text-muted-foreground" aria-hidden />
          <span className={row.checkOutAt === null ? "text-muted-foreground" : undefined}>{b}</span>
        </>
      )}
    </span>
  );
}

function durationText(row: VisitAdminRow): string {
  return row.durationMin !== null && row.checkOutAt !== null ? formatDuration(row.durationMin) : "—";
}

export function VisitsTable() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const table = useTableState();
  const verification = parseVerificationFilter(searchParams.get("verification"));
  const status = parseVisitStatusFilter(searchParams.get("status"));
  const range = React.useMemo(
    () => resolveDateRange(searchParams.get("from"), searchParams.get("to"), todayPk()),
    [searchParams],
  );

  const query = useListQuery<VisitAdminRow>({
    key: "visits",
    endpoint: "/api/portal/visits",
    params: { page: table.page, pageSize: table.pageSize, q: table.q, sort: table.sort, verification, status, ...range },
  });
  const summary = useVisitsSummary(range);

  function setParam(key: string, value: string | null) {
    const sp = new URLSearchParams(window.location.search);
    if (!value || value === "all") sp.delete(key);
    else sp.set(key, value);
    sp.delete("page");
    const qs = sp.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  }

  const columns = React.useMemo<PortalColumnDef<VisitAdminRow>[]>(
    () => [
      {
        id: "employee",
        header: "Employee",
        accessorFn: (r) => r.employee.fullName,
        meta: { sortable: true, className: "min-w-48" },
        cell: ({ row }) => <EmployeeCell row={row.original} />,
      },
      {
        id: "client",
        header: "Client / site",
        accessorFn: (r) => r.client.name,
        meta: { sortable: true, className: "min-w-48" },
        cell: ({ row }) => <PlaceCell row={row.original} />,
      },
      {
        id: "date",
        header: "Date",
        accessorFn: (r) => r.date,
        meta: { sortable: true },
        cell: ({ row }) => <span className="whitespace-nowrap">{formatDate(row.original.date)}</span>,
      },
      {
        id: "times",
        header: "In → out",
        accessorFn: (r) => r.checkInAt,
        meta: { sortable: false },
        cell: ({ row }) => <TimesCell row={row.original} />,
      },
      {
        id: "duration",
        header: "Duration",
        accessorFn: (r) => r.durationMin,
        meta: { sortable: true },
        cell: ({ row }) => <span className="tabular-nums">{durationText(row.original)}</span>,
      },
      {
        id: "verification",
        header: "Result",
        accessorFn: (r) => r.verification,
        meta: { sortable: true },
        cell: ({ row }) => <VerificationBadge verification={row.original.verification} />,
      },
      {
        id: "reasons",
        header: "Reasons",
        accessorFn: (r) => r.reasons.length,
        meta: { sortable: false, className: "min-w-40" },
        cell: ({ row }) => <ReasonChips reasons={row.original.reasons} />,
      },
      {
        id: "confirmation",
        header: "Client",
        accessorFn: (r) => r.confirmation,
        meta: { sortable: false },
        cell: ({ row }) => <ConfirmationIcon state={row.original.confirmation} />,
      },
    ],
    [],
  );

  const s = summary.data;
  return (
    <div className="space-y-6">
      <PageHeader title="Visits" description="Check-ins awaiting review first." />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Visits" value={s?.total ?? 0} loading={summary.isPending} icon={<ListChecksIcon />} hint="In the selected dates" />
        <StatCard label="Awaiting review" value={s?.awaitingReview ?? 0} loading={summary.isPending} icon={<ClipboardCheckIcon />} hint="Flagged, not yet reviewed" />
        <StatCard label="Flagged / rejected" value={s ? `${s.flagged} / ${s.rejected}` : 0} loading={summary.isPending} icon={<FlagIcon />} />
        <StatCard label="Disputed by client" value={s?.disputed ?? 0} loading={summary.isPending} icon={<MessageSquareWarningIcon />} />
      </div>
      <DataTable<VisitAdminRow>
        columns={columns}
        data={query.data?.items}
        total={query.data?.total ?? 0}
        page={table.page}
        pageSize={table.pageSize}
        onPageChange={table.setPage}
        onPageSizeChange={table.setPageSize}
        sort={table.sort}
        onSortChange={table.setSort}
        isLoading={query.isFetching}
        isError={query.isError}
        onRetry={() => void query.refetch()}
        searchValue={table.searchInput}
        onSearchChange={table.setQ}
        searchPlaceholder="Search employee, client or site"
        toolbar={
          <div className="flex flex-wrap items-end gap-2">
            <Select
              value={verification}
              items={VERIFICATION_ITEMS}
              onValueChange={(v) => setParam("verification", parseVerificationFilter(v as string | null) satisfies VerificationFilter)}
            >
              <SelectTrigger aria-label="Filter by result" className="w-36">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {VERIFICATION_ITEMS.map((i) => (
                  <SelectItem key={i.value} value={i.value}>{i.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select
              value={status}
              items={STATUS_ITEMS}
              onValueChange={(v) => setParam("status", parseVisitStatusFilter(v as string | null) satisfies VisitStatusFilter)}
            >
              <SelectTrigger aria-label="Filter by visit status" className="w-36">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {STATUS_ITEMS.map((i) => (
                  <SelectItem key={i.value} value={i.value}>{i.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <div className="space-y-1">
              <Label htmlFor="visits-from" className="text-xs text-muted-foreground">From</Label>
              <Input id="visits-from" type="date" className="w-40" value={range.from} max={range.to} onChange={(e) => setParam("from", e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label htmlFor="visits-to" className="text-xs text-muted-foreground">To</Label>
              <Input id="visits-to" type="date" className="w-40" value={range.to} min={range.from} onChange={(e) => setParam("to", e.target.value)} />
            </div>
          </div>
        }
        emptyState={{
          icon: <XCircleIcon />,
          title: "No visits found",
          description: "Try a wider date range or different filters.",
        }}
        getRowId={(r) => r.id}
        onRowClick={(r) => router.push(`/admin/visits/${r.id}`)}
        mobileCard={(r) => (
          <div className="space-y-3">
            <div className="flex items-start justify-between gap-2">
              <EmployeeCell row={r} />
              <VerificationBadge verification={r.verification} />
            </div>
            <div className="flex items-center justify-between gap-2 text-sm">
              <PlaceCell row={r} />
              <ConfirmationIcon state={r.confirmation} />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-muted-foreground">
              <span>{formatDate(r.date)}</span>
              <TimesCell row={r} />
              <span className="tabular-nums">{durationText(r)}</span>
            </div>
            {r.reasons.length > 0 && <ReasonChips reasons={r.reasons} />}
          </div>
        )}
      />
    </div>
  );
}
