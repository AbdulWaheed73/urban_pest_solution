"use client";

import * as React from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { AlertTriangleIcon, BuildingIcon, EyeIcon, WalletIcon } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  DataTable,
  RowActions,
  StatCard,
  actionsColumn,
  dateColumn,
  moneyColumn,
  textColumn,
  type PortalColumnDef,
  type RowActionItem,
} from "@/components/portal";
import { useReceivablesSummary } from "@/hooks/portal/use-client-finance";
import { useListQuery } from "@/hooks/portal/use-list-query";
import { useTableState } from "@/hooks/portal/use-table-state";
import { parseReceivablesFilter } from "@/lib/portal/client-finance-query";
import { formatDate, formatPKR } from "@/lib/portal/format";
import type { ReceivableRow, ReceivablesFilter } from "@/lib/portal/schemas/finance";
import { cn } from "@/lib/utils";

const FILTER_ITEMS = [
  { value: "all", label: "All clients" },
  { value: "overdue", label: "Overdue" },
  { value: "outstanding", label: "Outstanding" },
];

const clientHref = (r: ReceivableRow) => `/admin/clients/${r.clientId}?tab=finance`;

export function ReceivablesTable() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const table = useTableState();
  const filter = parseReceivablesFilter(searchParams.get("filter"));
  const summary = useReceivablesSummary();

  // Default order is -outstanding (server side); mirror it so the header arrow shows.
  const sort = table.sort ?? "-outstanding";
  const query = useListQuery<ReceivableRow>({
    key: "receivables",
    endpoint: "/api/portal/finance/receivables",
    params: { page: table.page, pageSize: table.pageSize, q: table.q, sort, filter },
  });

  function setFilter(next: ReceivablesFilter) {
    const sp = new URLSearchParams(window.location.search);
    if (next === "all") sp.delete("filter");
    else sp.set("filter", next);
    sp.delete("page");
    const qs = sp.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  }

  const actionItems = React.useCallback(
    (row: ReceivableRow): RowActionItem[] => [
      { label: "Open client", icon: <EyeIcon />, onClick: () => router.push(clientHref(row)) },
    ],
    [router],
  );

  const columns = React.useMemo<PortalColumnDef<ReceivableRow>[]>(
    () => [
      {
        id: "name",
        header: "Client",
        accessorFn: (r) => r.name,
        meta: { sortable: true, className: "min-w-48" },
        cell: ({ row }) => <span className="font-medium">{row.original.name}</span>,
      },
      textColumn<ReceivableRow>("city", "City", { sortable: false }),
      moneyColumn<ReceivableRow>("totalDue", "Due", { sortable: false }),
      moneyColumn<ReceivableRow>("totalPaid", "Paid", { sortable: false }),
      moneyColumn<ReceivableRow>("outstanding", "Outstanding"),
      {
        ...moneyColumn<ReceivableRow>("overdueAmount", "Overdue"),
        cell: ({ row }) => (
          <span className={cn("tabular-nums", row.original.overdueAmount > 0 && "font-medium text-destructive")}>
            {formatPKR(row.original.overdueAmount)}
          </span>
        ),
      },
      dateColumn<ReceivableRow>("nextDueDate", "Next due"),
      actionsColumn<ReceivableRow>(actionItems),
    ],
    [actionItems],
  );

  const s = summary.data;
  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Total outstanding" value={formatPKR(s?.totalOutstanding ?? 0)} icon={<WalletIcon />} loading={summary.isPending} />
        <StatCard
          label="Overdue amount"
          value={<span className={cn((s?.overdueAmount ?? 0) > 0 && "text-destructive")}>{formatPKR(s?.overdueAmount ?? 0)}</span>}
          icon={<AlertTriangleIcon />}
          loading={summary.isPending}
        />
        <StatCard label="Clients overdue" value={s?.clientsOverdue ?? 0} icon={<BuildingIcon />} loading={summary.isPending} />
      </div>
      <DataTable<ReceivableRow>
        columns={columns}
        data={query.data?.items}
        total={query.data?.total ?? 0}
        page={table.page}
        pageSize={table.pageSize}
        onPageChange={table.setPage}
        onPageSizeChange={table.setPageSize}
        sort={sort}
        onSortChange={table.setSort}
        isLoading={query.isFetching}
        isError={query.isError}
        onRetry={() => void query.refetch()}
        searchValue={table.searchInput}
        onSearchChange={table.setQ}
        searchPlaceholder="Search client or city"
        toolbar={
          <Select
            value={filter}
            items={FILTER_ITEMS}
            onValueChange={(v) => setFilter(parseReceivablesFilter(v as string | null))}
          >
            <SelectTrigger aria-label="Filter receivables" className="w-40">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {FILTER_ITEMS.map((i) => (
                <SelectItem key={i.value} value={i.value}>
                  {i.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        }
        emptyState={{
          icon: <WalletIcon />,
          title: filter === "all" ? "No clients to show" : filter === "overdue" ? "Nothing overdue" : "Nothing outstanding",
          description:
            filter === "all"
              ? "Active clients and what they owe will be listed here."
              : "Try a different filter.",
        }}
        getRowId={(r) => r.clientId}
        onRowClick={(r) => router.push(clientHref(r))}
        mobileCard={(r) => (
          <div className="space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="truncate font-medium">{r.name}</p>
                <p className="text-xs text-muted-foreground">{r.city}</p>
              </div>
              <div onClick={(e) => e.stopPropagation()}>
                <RowActions items={actionItems(r)} />
              </div>
            </div>
            <dl className="grid grid-cols-2 gap-2 text-sm">
              <div>
                <dt className="text-xs text-muted-foreground">Outstanding</dt>
                <dd className="tabular-nums">{formatPKR(r.outstanding)}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">Overdue</dt>
                <dd className={cn("tabular-nums", r.overdueAmount > 0 && "font-medium text-destructive")}>
                  {formatPKR(r.overdueAmount)}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">Paid</dt>
                <dd className="tabular-nums">{formatPKR(r.totalPaid)}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">Next due</dt>
                <dd>{r.nextDueDate ? formatDate(r.nextDueDate) : "—"}</dd>
              </div>
            </dl>
          </div>
        )}
      />
    </div>
  );
}
