"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { EyeIcon, PencilIcon, PlusIcon, PowerIcon, PowerOffIcon, BuildingIcon } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  DataTable,
  PageHeader,
  RowActions,
  actionsColumn,
  badgeColumn,
  textColumn,
  type PortalColumnDef,
  type RowActionItem,
} from "@/components/portal";
import { ClientAvatar } from "@/components/portal/clients/client-avatar";
import { ClientFormDialog } from "@/components/portal/clients/client-form-dialog";
import { CLIENT_STATUS_BADGE, ClientStatusBadge, ClientStatusDialog } from "@/components/portal/clients/client-status";
import { fetchClient } from "@/hooks/portal/use-clients";
import { useListQuery } from "@/hooks/portal/use-list-query";
import { useTableState } from "@/hooks/portal/use-table-state";
import { toPkDate } from "@/lib/portal/dates";
import { formatDate } from "@/lib/portal/format";
import type { ClientDetail, ClientListItem, ClientStatusFilter } from "@/lib/portal/schemas/clients";

const STATUS_ITEMS = [
  { value: "all", label: "All statuses" },
  { value: "active", label: "Active" },
  { value: "inactive", label: "Inactive" },
];

function parseStatus(v: string | null): ClientStatusFilter {
  return v === "active" || v === "inactive" ? v : "all";
}

function ClientCell({ row }: { row: ClientListItem }) {
  return (
    <div className="flex min-w-0 items-center gap-3">
      <ClientAvatar client={row} />
      <div className="min-w-0">
        <p className="truncate font-medium">{row.name}</p>
        {row.legalName && <p className="truncate text-xs text-muted-foreground">{row.legalName}</p>}
      </div>
    </div>
  );
}

export function ClientsTable() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const table = useTableState();
  const status = parseStatus(searchParams.get("status"));

  const [createOpen, setCreateOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<ClientDetail | null>(null);
  const [statusTarget, setStatusTarget] = React.useState<ClientListItem | null>(null);

  const query = useListQuery<ClientListItem>({
    key: "clients",
    endpoint: "/api/portal/clients",
    params: { page: table.page, pageSize: table.pageSize, q: table.q, sort: table.sort, status },
  });

  function setStatusFilter(next: ClientStatusFilter) {
    const sp = new URLSearchParams(window.location.search);
    if (next === "all") sp.delete("status");
    else sp.set("status", next);
    sp.delete("page");
    const qs = sp.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  }

  async function openEdit(row: ClientListItem) {
    try {
      setEditing(await fetchClient(row.id));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not load client");
    }
  }

  const actionItems = React.useCallback(
    (row: ClientListItem): RowActionItem[] => [
      { label: "View", icon: <EyeIcon />, onClick: () => router.push(`/admin/clients/${row.id}`) },
      { label: "Edit", icon: <PencilIcon />, onClick: () => void openEdit(row) },
      row.status === "active"
        ? { label: "Deactivate", icon: <PowerOffIcon />, destructive: true, onClick: () => setStatusTarget(row) }
        : { label: "Activate", icon: <PowerIcon />, onClick: () => setStatusTarget(row) },
    ],
    [router],
  );

  const columns = React.useMemo<PortalColumnDef<ClientListItem>[]>(
    () => [
      {
        id: "name",
        header: "Client",
        accessorFn: (r) => r.name,
        meta: { sortable: true, className: "min-w-56" },
        cell: ({ row }) => <ClientCell row={row.original} />,
      },
      textColumn<ClientListItem>("city", "City"),
      { ...textColumn<ClientListItem>("phone", "Phone", { sortable: false }) },
      {
        id: "sitesCount",
        header: "Sites",
        accessorFn: (r) => r.sitesCount,
        meta: { sortable: false, className: "text-right tabular-nums" },
        cell: ({ row }) => <span className="tabular-nums">{row.original.sitesCount}</span>,
      },
      badgeColumn<ClientListItem>("status", "Status", CLIENT_STATUS_BADGE),
      {
        id: "createdAt",
        header: "Created",
        accessorFn: (r) => r.createdAt,
        meta: { sortable: true },
        cell: ({ row }) => formatDate(toPkDate(row.original.createdAt)),
      },
      actionsColumn<ClientListItem>(actionItems),
    ],
    [actionItems],
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Clients"
        description="Customer companies, their sites and billing."
        actions={
          <Button onClick={() => setCreateOpen(true)}>
            <PlusIcon data-icon="inline-start" />
            New client
          </Button>
        }
      />
      <DataTable<ClientListItem>
        columns={columns}
        data={query.data?.items}
        total={query.data?.total ?? 0}
        page={table.page}
        pageSize={table.pageSize}
        onPageChange={table.setPage}
        onPageSizeChange={table.setPageSize}
        sort={table.sort ?? "name"}
        onSortChange={table.setSort}
        isLoading={query.isFetching}
        isError={query.isError}
        onRetry={() => void query.refetch()}
        searchValue={table.searchInput}
        onSearchChange={table.setQ}
        searchPlaceholder="Search name, city or phone"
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
          icon: <BuildingIcon />,
          title: status === "all" ? "No clients yet" : `No ${status} clients`,
          description: status === "all" ? "Create your first client to get started." : "Try a different status filter.",
          action:
            status === "all" ? (
              <Button onClick={() => setCreateOpen(true)}>
                <PlusIcon data-icon="inline-start" />
                New client
              </Button>
            ) : undefined,
        }}
        getRowId={(r) => r.id}
        onRowClick={(r) => router.push(`/admin/clients/${r.id}`)}
        mobileCard={(r) => (
          <div className="space-y-3">
            <div className="flex items-start justify-between gap-2">
              <ClientCell row={r} />
              <div onClick={(e) => e.stopPropagation()}>
                <RowActions items={actionItems(r)} />
              </div>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-muted-foreground">
              <span>
                {r.city} · {r.sitesCount} {r.sitesCount === 1 ? "site" : "sites"}
              </span>
              <ClientStatusBadge status={r.status} />
            </div>
            {r.phone && (
              <Link
                href={`tel:${r.phone}`}
                onClick={(e) => e.stopPropagation()}
                className="text-sm text-primary underline-offset-4 hover:underline"
              >
                {r.phone}
              </Link>
            )}
          </div>
        )}
      />
      <ClientFormDialog open={createOpen} onOpenChange={setCreateOpen} />
      <ClientFormDialog
        open={editing !== null}
        onOpenChange={(open) => !open && setEditing(null)}
        client={editing ?? undefined}
      />
      <ClientStatusDialog client={statusTarget} onClose={() => setStatusTarget(null)} />
    </div>
  );
}
