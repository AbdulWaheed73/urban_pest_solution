"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { EyeIcon, PencilIcon, PlusIcon, PowerIcon, PowerOffIcon, SmartphoneIcon, UsersIcon } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  DataTable,
  PageHeader,
  RowActions,
  actionsColumn,
  dateColumn,
  moneyColumn,
  textColumn,
  type PortalColumnDef,
  type RowActionItem,
} from "@/components/portal";
import { EmployeeAvatar } from "@/components/portal/employees/employee-avatar";
import { EmployeeFormDialog } from "@/components/portal/employees/employee-form-dialog";
import {
  EmployeeStatusBadge,
  EmployeeStatusDialog,
} from "@/components/portal/employees/employee-status";
import { fetchEmployee } from "@/hooks/portal/use-employees";
import { useListQuery } from "@/hooks/portal/use-list-query";
import { useTableState } from "@/hooks/portal/use-table-state";
import { formatPKR } from "@/lib/portal/format";
import type { EmployeeDetail, EmployeeListItem, EmployeeStatusFilter } from "@/lib/portal/schemas/employees";

const STATUS_ITEMS = [
  { value: "all", label: "All statuses" },
  { value: "active", label: "Active" },
  { value: "inactive", label: "Inactive" },
];

function parseStatus(v: string | null): EmployeeStatusFilter {
  return v === "active" || v === "inactive" ? v : "all";
}

function EmployeeCell({ row }: { row: EmployeeListItem }) {
  return (
    <div className="flex min-w-0 items-center gap-3">
      <EmployeeAvatar employee={row} />
      <div className="min-w-0">
        <p className="truncate font-medium">{row.fullName}</p>
        {row.designation && <p className="truncate text-xs text-muted-foreground">{row.designation}</p>}
      </div>
    </div>
  );
}

function LoginBadge({ row }: { row: EmployeeListItem }) {
  if (!row.hasLogin) return <Badge variant="outline">None</Badge>;
  return row.loginActive ? (
    <Badge variant="secondary" className="bg-forest/10 text-forest">
      Active
    </Badge>
  ) : (
    <Badge variant="destructive">Disabled</Badge>
  );
}

export function EmployeesTable() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const table = useTableState();
  const status = parseStatus(searchParams.get("status"));

  const [createOpen, setCreateOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<EmployeeDetail | null>(null);
  const [statusTarget, setStatusTarget] = React.useState<EmployeeListItem | null>(null);

  const query = useListQuery<EmployeeListItem>({
    key: "employees",
    endpoint: "/api/portal/employees",
    params: { page: table.page, pageSize: table.pageSize, q: table.q, sort: table.sort, status },
  });

  function setStatusFilter(next: EmployeeStatusFilter) {
    const sp = new URLSearchParams(window.location.search);
    if (next === "all") sp.delete("status");
    else sp.set("status", next);
    sp.delete("page");
    const qs = sp.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  }

  async function openEdit(row: EmployeeListItem) {
    try {
      setEditing(await fetchEmployee(row.id));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not load employee");
    }
  }

  const actionItems = React.useCallback(
    (row: EmployeeListItem): RowActionItem[] => [
      { label: "View", icon: <EyeIcon />, onClick: () => router.push(`/admin/employees/${row.id}`) },
      { label: "Edit", icon: <PencilIcon />, onClick: () => void openEdit(row) },
      row.status === "active"
        ? { label: "Deactivate", icon: <PowerOffIcon />, destructive: true, onClick: () => setStatusTarget(row) }
        : { label: "Activate", icon: <PowerIcon />, onClick: () => setStatusTarget(row) },
    ],
    [router],
  );

  const columns = React.useMemo<PortalColumnDef<EmployeeListItem>[]>(
    () => [
      {
        id: "fullName",
        header: "Employee",
        accessorFn: (r) => r.fullName,
        meta: { sortable: true, className: "min-w-56" },
        cell: ({ row }) => <EmployeeCell row={row.original} />,
      },
      textColumn<EmployeeListItem>("phone", "Phone", { sortable: false }),
      dateColumn<EmployeeListItem>("joinedOn", "Joined"),
      moneyColumn<EmployeeListItem>("baseSalary", "Salary"),
      {
        id: "status",
        header: "Status",
        accessorFn: (r) => r.status,
        meta: { sortable: true },
        cell: ({ row }) => <EmployeeStatusBadge status={row.original.status} />,
      },
      {
        id: "login",
        header: "Login",
        accessorFn: (r) => (r.hasLogin ? (r.loginActive ? "active" : "disabled") : "none"),
        meta: { sortable: false },
        cell: ({ row }) => <LoginBadge row={row.original} />,
      },
      {
        id: "device",
        header: "Device",
        accessorFn: (r) => r.deviceBound,
        meta: { sortable: false },
        cell: ({ row }) =>
          row.original.deviceBound ? (
            <SmartphoneIcon className="size-4 text-forest" aria-label="Device bound" />
          ) : (
            <span className="text-muted-foreground">—</span>
          ),
      },
      actionsColumn<EmployeeListItem>(actionItems),
    ],
    [actionItems],
  );


  return (
    <div className="space-y-6">
      <PageHeader
        title="Employees"
        description="Staff, salaries, logins and registered devices."
        actions={
          <Button onClick={() => setCreateOpen(true)}>
            <PlusIcon data-icon="inline-start" />
            New employee
          </Button>
        }
      />
      <DataTable<EmployeeListItem>
        columns={columns}
        data={query.data?.items}
        total={query.data?.total ?? 0}
        page={table.page}
        pageSize={table.pageSize}
        onPageChange={table.setPage}
        onPageSizeChange={table.setPageSize}
        sort={table.sort ?? "fullName"}
        onSortChange={table.setSort}
        isLoading={query.isFetching}
        isError={query.isError}
        onRetry={() => void query.refetch()}
        searchValue={table.searchInput}
        onSearchChange={table.setQ}
        searchPlaceholder="Search name, phone, CNIC or designation"
        toolbar={
          <Select
            value={status}
            items={STATUS_ITEMS}
            onValueChange={(v) => setStatusFilter(parseStatus(v as string | null))}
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
        }
        emptyState={{
          icon: <UsersIcon />,
          title: status === "all" ? "No employees yet" : `No ${status} employees`,
          description:
            status === "all" ? "Add your first employee to get started." : "Try a different status filter.",
          action:
            status === "all" ? (
              <Button onClick={() => setCreateOpen(true)}>
                <PlusIcon data-icon="inline-start" />
                New employee
              </Button>
            ) : undefined,
        }}
        getRowId={(r) => r.id}
        onRowClick={(r) => router.push(`/admin/employees/${r.id}`)}
        mobileCard={(r) => (
          <div className="space-y-3">
            <div className="flex items-start justify-between gap-2">
              <EmployeeCell row={r} />
              <div onClick={(e) => e.stopPropagation()}>
                <RowActions items={actionItems(r)} />
              </div>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-muted-foreground">
              <span className="tabular-nums">{formatPKR(r.baseSalary)}</span>
              <EmployeeStatusBadge status={r.status} />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
              <Link
                href={`tel:${r.phone}`}
                onClick={(e) => e.stopPropagation()}
                className="text-primary underline-offset-4 hover:underline"
              >
                {r.phone}
              </Link>
              <span className="flex items-center gap-2">
                <LoginBadge row={r} />
                {r.deviceBound && <SmartphoneIcon className="size-4 text-forest" aria-label="Device bound" />}
              </span>
            </div>
          </div>
        )}
      />
      <EmployeeFormDialog open={createOpen} onOpenChange={setCreateOpen} />
      <EmployeeFormDialog
        open={editing !== null}
        onOpenChange={(open) => !open && setEditing(null)}
        employee={editing ?? undefined}
      />
      <EmployeeStatusDialog employee={statusTarget} onClose={() => setStatusTarget(null)} />
    </div>
  );
}
