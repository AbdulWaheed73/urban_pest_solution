"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { CalendarClockIcon, EyeIcon, LinkIcon, PlusIcon, UserRoundXIcon, UsersIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  DataTable,
  PageHeader,
  RowActions,
  StatCard,
  actionsColumn,
  type PortalColumnDef,
  type RowActionItem,
} from "@/components/portal";
import { AssignmentFormDialog } from "@/components/portal/assignments/assignment-form-dialog";
import { AssignmentStatusBadge, PersonCell } from "@/components/portal/assignments/assignment-parts";
import { useAssignmentActions } from "@/components/portal/assignments/use-assignment-actions";
import { DatePickerField } from "@/components/portal/finance/date-picker-field";
import { useAssignmentSummary } from "@/hooks/portal/use-assignments";
import { useListQuery } from "@/hooks/portal/use-list-query";
import { useTableState } from "@/hooks/portal/use-table-state";
import { todayPk } from "@/lib/portal/dates";
import { formatDate } from "@/lib/portal/format";
import {
  parseAssignmentStatusFilter,
  type AssignmentRow,
  type AssignmentStatusFilter,
} from "@/lib/portal/schemas/assignments";

const STATUS_ITEMS = [
  { value: "active", label: "Active" },
  { value: "upcoming", label: "Upcoming" },
  { value: "ended", label: "Ended" },
  { value: "inactive", label: "Disabled" },
  { value: "all", label: "All statuses" },
];

const ISO = /^\d{4}-\d{2}-\d{2}$/;

function SiteCell({ row }: { row: AssignmentRow }) {
  return (
    <div className="min-w-0">
      <p className="truncate font-medium">{row.site.name}</p>
      <p className="truncate text-xs text-muted-foreground">{row.site.address}</p>
    </div>
  );
}

const toText = (r: AssignmentRow) => (r.endDate ? formatDate(r.endDate) : "Open-ended");

export function AssignmentsTable() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const table = useTableState();
  const status = parseAssignmentStatusFilter(searchParams.get("status"));
  const dateParam = searchParams.get("date");
  const date = dateParam && ISO.test(dateParam) ? dateParam : todayPk();

  const [createOpen, setCreateOpen] = React.useState(false);
  const { actionsFor, dialogs } = useAssignmentActions();

  const summary = useAssignmentSummary(date);
  const query = useListQuery<AssignmentRow>({
    key: "assignments",
    endpoint: "/api/portal/assignments",
    params: { page: table.page, pageSize: table.pageSize, q: table.q, sort: table.sort, status, date },
  });

  function setParam(name: "status" | "date", value: string | null) {
    const sp = new URLSearchParams(window.location.search);
    if (value === null) sp.delete(name);
    else sp.set(name, value);
    sp.delete("page");
    const qs = sp.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  }

  const rowActions = React.useCallback(
    (row: AssignmentRow): RowActionItem[] => [
      { label: "View employee", icon: <EyeIcon />, onClick: () => router.push(`/admin/employees/${row.employee.id}?tab=assignments`) },
      ...actionsFor(row),
    ],
    [router, actionsFor],
  );

  const columns = React.useMemo<PortalColumnDef<AssignmentRow>[]>(
    () => [
      {
        id: "employee",
        header: "Employee",
        accessorFn: (r) => r.employee.fullName,
        meta: { sortable: true, className: "min-w-56" },
        cell: ({ row }) => <PersonCell person={row.original.employee} />,
      },
      {
        id: "client",
        header: "Client",
        accessorFn: (r) => r.client.name,
        meta: { sortable: true },
        cell: ({ row }) => (
          <Link
            href={`/admin/clients/${row.original.client.id}`}
            onClick={(e) => e.stopPropagation()}
            className="hover:underline"
          >
            {row.original.client.name}
          </Link>
        ),
      },
      {
        id: "site",
        header: "Site",
        accessorFn: (r) => r.site.name,
        meta: { sortable: true, className: "min-w-48" },
        cell: ({ row }) => <SiteCell row={row.original} />,
      },
      {
        id: "startDate",
        header: "From",
        accessorFn: (r) => r.startDate,
        meta: { sortable: true },
        cell: ({ row }) => formatDate(row.original.startDate),
      },
      {
        id: "endDate",
        header: "To",
        accessorFn: (r) => r.endDate,
        meta: { sortable: true },
        cell: ({ row }) =>
          row.original.endDate ? formatDate(row.original.endDate) : <span className="text-muted-foreground">Open-ended</span>,
      },
      {
        id: "status",
        header: "Status",
        accessorFn: (r) => r.status,
        meta: { sortable: false },
        cell: ({ row }) => <AssignmentStatusBadge status={row.original.status} />,
      },
      actionsColumn<AssignmentRow>(rowActions),
    ],
    [rowActions],
  );

  const assignButton = (
    <Button onClick={() => setCreateOpen(true)}>
      <PlusIcon data-icon="inline-start" />
      Assign
    </Button>
  );

  const isToday = date === todayPk();
  const when = isToday ? "today" : `on ${formatDate(date)}`;

  return (
    <div className="space-y-6">
      <PageHeader title="Assignments" description="Who is where" actions={assignButton} />
      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard
          label={isToday ? "Active today" : "Active on date"}
          value={summary.data?.activeToday ?? 0}
          hint={`Assignments running ${when}`}
          icon={<UsersIcon />}
          loading={summary.isPending}
        />
        <StatCard
          label="Upcoming"
          value={summary.data?.upcoming ?? 0}
          hint={`Starting after ${isToday ? "today" : formatDate(date)}`}
          icon={<CalendarClockIcon />}
          loading={summary.isPending}
        />
        <StatCard
          label={isToday ? "Employees unassigned today" : "Employees unassigned"}
          value={summary.data?.unassignedEmployees ?? 0}
          hint={`Active staff with no site ${when}`}
          icon={<UserRoundXIcon />}
          loading={summary.isPending}
        />
      </div>
      <DataTable<AssignmentRow>
        columns={columns}
        data={query.data?.items}
        total={query.data?.total ?? 0}
        page={table.page}
        pageSize={table.pageSize}
        onPageChange={table.setPage}
        onPageSizeChange={table.setPageSize}
        sort={table.sort ?? "employee"}
        onSortChange={table.setSort}
        isLoading={query.isFetching}
        isError={query.isError}
        onRetry={() => void query.refetch()}
        searchValue={table.searchInput}
        onSearchChange={table.setQ}
        searchPlaceholder="Search employee, site or client"
        toolbar={
          <div className="flex flex-wrap items-center gap-2">
            <div className="w-44">
              <DatePickerField
                id="assignments-date"
                value={date}
                onChange={(iso) => setParam("date", iso === todayPk() ? null : iso)}
              />
            </div>
            <Select
              value={status}
              items={STATUS_ITEMS}
              onValueChange={(v) => setParam("status", v === "active" ? null : String(v))}
            >
              <SelectTrigger aria-label="Filter by status" className="w-36">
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
        }
        emptyState={{
          icon: <LinkIcon />,
          title: status === "all" ? "No assignments yet" : `No ${labelFor(status)} assignments`,
          description:
            status === "all"
              ? "Assign an employee to a site to get started."
              : `Nothing matches ${when}. Try another date or status.`,
          action: status === "all" ? assignButton : undefined,
        }}
        getRowId={(r) => r.id}
        onRowClick={(r) => router.push(`/admin/employees/${r.employee.id}?tab=assignments`)}
        mobileCard={(r) => (
          <div className="space-y-3">
            <div className="flex items-start justify-between gap-2">
              <PersonCell person={r.employee} />
              <div onClick={(e) => e.stopPropagation()}>
                <RowActions items={rowActions(r)} />
              </div>
            </div>
            <div className="space-y-0.5">
              <SiteCell row={r} />
              <p className="text-xs text-muted-foreground">{r.client.name}</p>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-muted-foreground">
              <span>
                {formatDate(r.startDate)} to {toText(r)}
              </span>
              <AssignmentStatusBadge status={r.status} />
            </div>
          </div>
        )}
      />
      <AssignmentFormDialog open={createOpen} onOpenChange={setCreateOpen} />
      {dialogs}
    </div>
  );
}

function labelFor(s: AssignmentStatusFilter): string {
  return STATUS_ITEMS.find((i) => i.value === s)?.label.toLowerCase() ?? s;
}
