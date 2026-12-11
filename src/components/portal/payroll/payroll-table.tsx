"use client";

import * as React from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { BanknoteIcon, CheckCheckIcon, EyeIcon, LockIcon, RotateCcwIcon, UsersIcon, WalletIcon, MinusCircleIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  DataTable,
  RowActions,
  StatCard,
  actionsColumn,
  type PortalColumnDef,
  type RowActionItem,
} from "@/components/portal";
import { EmployeeAvatar } from "@/components/portal/employees/employee-avatar";
import { MonthNavigator } from "@/components/portal/attendance/month-navigator";
import { useRecomputePayroll, usePayrollList } from "@/hooks/portal/use-payroll";
import { useTableState } from "@/hooks/portal/use-table-state";
import { todayPk } from "@/lib/portal/dates";
import { formatPKR } from "@/lib/portal/format";
import { availableActions, monthState } from "@/lib/portal/payroll-rules";
import { PAYROLL_FILTERS, type PayrollFilter, type PayrollRow } from "@/lib/portal/schemas/payroll";
import { cn } from "@/lib/utils";
import { PayrollActionDialogs, type PayrollConfirmAction, type PayrollConfirmTarget } from "./payroll-action-dialogs";
import { PayrollBreakdownDialog } from "./payroll-breakdown-dialog";
import { PayrollStatusBadge } from "./payroll-status";

const FILTER_ITEMS: Array<{ value: PayrollFilter; label: string }> = [
  { value: "all", label: "All statuses" },
  { value: "draft", label: "Draft" },
  { value: "finalized", label: "Finalized" },
  { value: "paid", label: "Paid" },
  { value: "stale", label: "Stale" },
];

const parseFilter = (v: string | null): PayrollFilter =>
  (PAYROLL_FILTERS as readonly string[]).includes(v ?? "") ? (v as PayrollFilter) : "all";

const signed = (n: number) => (n > 0 ? `+${formatPKR(n)}` : n < 0 ? formatPKR(n) : formatPKR(0));

export function PayrollTable() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const table = useTableState();
  const today = todayPk();
  const year = Number(searchParams.get("year")) || Number(today.slice(0, 4));
  const monthRaw = Number(searchParams.get("month"));
  const month = monthRaw >= 1 && monthRaw <= 12 ? monthRaw : Number(today.slice(5, 7));
  const filter = parseFilter(searchParams.get("pstatus"));
  const sort = table.sort ?? "name";
  const state = monthState(year, month, today);

  // `?period=<id>` deep-links straight into the breakdown dialog (development aid only).
  const [openId, setOpenId] = React.useState<string | null>(() =>
    process.env.NODE_ENV !== "production" ? searchParams.get("period") : null,
  );
  const [confirm, setConfirm] = React.useState<PayrollConfirmTarget | null>(null);
  const recompute = useRecomputePayroll();

  const query = usePayrollList({ year, month, page: table.page, pageSize: table.pageSize, q: table.q, status: filter, sort });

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

  const ask = React.useCallback((action: PayrollConfirmAction, r: PayrollRow) => {
    setConfirm({
      action,
      periodId: r.id,
      employeeName: r.employee.fullName,
      year: r.year,
      month: r.month,
      netPay: r.netPay,
      stale: r.stale,
    });
  }, []);

  const actionItems = React.useCallback(
    (r: PayrollRow): RowActionItem[] => {
      const avail = availableActions(r.status, monthState(r.year, r.month, todayPk()));
      return [
        { label: "View breakdown", icon: <EyeIcon />, onClick: () => setOpenId(r.id) },
        ...(avail.includes("finalize") ? [{ label: "Finalize", icon: <LockIcon />, onClick: () => ask("finalize", r) }] : []),
        ...(avail.includes("pay") ? [{ label: "Mark paid", icon: <CheckCheckIcon />, onClick: () => ask("pay", r) }] : []),
        ...(avail.includes("reopen") ? [{ label: "Reopen", icon: <RotateCcwIcon />, destructive: true, onClick: () => ask("reopen", r) }] : []),
      ];
    },
    [ask],
  );

  const columns = React.useMemo<PortalColumnDef<PayrollRow>[]>(
    () => [
      {
        id: "name",
        header: "Employee",
        accessorFn: (r) => r.employee.fullName,
        meta: { sortable: true, className: "min-w-52" },
        cell: ({ row }) => (
          <div className="flex items-center gap-3">
            <EmployeeAvatar employee={row.original.employee} />
            <div className="min-w-0">
              <p className="truncate font-medium">{row.original.employee.fullName}</p>
              {row.original.employee.designation && (
                <p className="truncate text-xs text-muted-foreground">{row.original.employee.designation}</p>
              )}
            </div>
          </div>
        ),
      },
      {
        id: "baseSalary",
        header: "Base",
        accessorFn: (r) => r.baseSalary,
        meta: { sortable: false, className: "text-right tabular-nums" },
        cell: ({ row }) => <span className="tabular-nums">{formatPKR(row.original.baseSalary)}</span>,
      },
      {
        id: "employedDays",
        header: "Employed",
        accessorFn: (r) => r.employedDays,
        meta: { sortable: false, className: "text-right tabular-nums" },
        cell: ({ row }) => (
          <span className="tabular-nums" title="Employed days / calendar days">
            {row.original.employedDays}/{row.original.calendarDays}
          </span>
        ),
      },
      {
        id: "presentDays",
        header: "Present",
        accessorFn: (r) => r.presentDays,
        meta: { sortable: false, className: "text-right tabular-nums" },
        cell: ({ row }) => <span className="tabular-nums">{row.original.presentDays}</span>,
      },
      {
        id: "absentDays",
        header: "Absent",
        accessorFn: (r) => r.absentDays,
        meta: { sortable: true, className: "text-right tabular-nums" },
        cell: ({ row }) => (
          <span className={cn("tabular-nums", row.original.absentDays > 0 && "font-medium text-destructive")}>{row.original.absentDays}</span>
        ),
      },
      {
        id: "deduction",
        header: "Deduction",
        accessorFn: (r) => r.deduction,
        meta: { sortable: false, className: "text-right tabular-nums" },
        cell: ({ row }) => (
          <span className={cn("tabular-nums", row.original.deduction > 0 && "text-destructive")}>
            {row.original.deduction > 0 ? `-${formatPKR(row.original.deduction)}` : formatPKR(0)}
          </span>
        ),
      },
      {
        id: "adjustmentsTotal",
        header: "Adjustments",
        accessorFn: (r) => r.adjustmentsTotal,
        meta: { sortable: false, className: "text-right tabular-nums" },
        cell: ({ row }) => (
          <span className={cn("tabular-nums", row.original.adjustmentsTotal < 0 && "text-destructive")}>{signed(row.original.adjustmentsTotal)}</span>
        ),
      },
      {
        id: "netPay",
        header: "Net pay",
        accessorFn: (r) => r.netPay,
        meta: { sortable: true, className: "text-right tabular-nums" },
        cell: ({ row }) => <span className="font-semibold tabular-nums">{formatPKR(row.original.netPay)}</span>,
      },
      {
        id: "status",
        header: "Status",
        accessorFn: (r) => r.status,
        meta: { sortable: false },
        cell: ({ row }) => <PayrollStatusBadge status={row.original.status} stale={row.original.stale} />,
      },
      actionsColumn<PayrollRow>(actionItems),
    ],
    [actionItems],
  );

  const totals = query.data?.totals;
  const loading = query.isPending;
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <MonthNavigator year={year} month={month} onChange={(n) => patchParams({ year: String(n.year), month: String(n.month) })} />
        <Button
          variant="outline"
          size="sm"
          disabled={recompute.isPending}
          onClick={() => recompute.mutate({ year, month })}
        >
          <RotateCcwIcon /> Recompute drafts
        </Button>
      </div>
      {state === "current" && (
        <p className="rounded-lg border border-amber/30 bg-amber/10 px-3 py-2 text-sm text-amber-dark">
          This month is still in progress. Figures are an expected net and can be finalized once the month has ended.
        </p>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Employees" value={totals?.employees ?? 0} icon={<UsersIcon />} loading={loading} />
        <StatCard label="Total net pay" value={formatPKR(totals?.totalNet ?? 0)} icon={<WalletIcon />} loading={loading} hint={`Base ${formatPKR(totals?.totalBase ?? 0)}`} />
        <StatCard
          label="Deductions"
          value={<span className={cn((totals?.totalDeductions ?? 0) > 0 && "text-destructive")}>{formatPKR(totals?.totalDeductions ?? 0)}</span>}
          icon={<MinusCircleIcon />}
          loading={loading}
        />
        <StatCard
          label="Finalized / Paid"
          value={`${totals?.finalized ?? 0} / ${totals?.paid ?? 0}`}
          icon={<BanknoteIcon />}
          loading={loading}
          hint={`${totals?.draft ?? 0} draft${totals?.stale ? `, ${totals.stale} stale` : ""}`}
        />
      </div>

      <DataTable<PayrollRow>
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
        searchPlaceholder="Search employee"
        toolbar={
          <Select
            value={filter}
            items={FILTER_ITEMS}
            onValueChange={(v) => patchParams({ pstatus: parseFilter(v as string | null) === "all" ? null : (v as string) })}
          >
            <SelectTrigger aria-label="Filter by payroll status" className="w-40">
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
          title: "No payroll rows",
          description: filter === "all" && !table.q ? "No employee was employed in this month." : "Try a different filter or search.",
        }}
        getRowId={(r) => r.id}
        onRowClick={(r) => setOpenId(r.id)}
        mobileCard={(r) => (
          <div className="space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div className="flex min-w-0 items-center gap-3">
                <EmployeeAvatar employee={r.employee} />
                <div className="min-w-0">
                  <p className="truncate font-medium">{r.employee.fullName}</p>
                  <div className="mt-0.5">
                    <PayrollStatusBadge status={r.status} stale={r.stale} />
                  </div>
                </div>
              </div>
              <div onClick={(e) => e.stopPropagation()}>
                <RowActions items={actionItems(r)} />
              </div>
            </div>
            <dl className="grid grid-cols-2 gap-2 text-sm">
              <div>
                <dt className="text-xs text-muted-foreground">Net pay</dt>
                <dd className="font-semibold tabular-nums">{formatPKR(r.netPay)}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">Base</dt>
                <dd className="tabular-nums">{formatPKR(r.baseSalary)}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">Absent</dt>
                <dd className={cn("tabular-nums", r.absentDays > 0 && "font-medium text-destructive")}>
                  {r.absentDays} <span className="text-muted-foreground">of {r.employedDays}/{r.calendarDays} days</span>
                </dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">Deduction / adj.</dt>
                <dd className="tabular-nums">
                  {r.deduction > 0 ? `-${formatPKR(r.deduction)}` : formatPKR(0)} / {signed(r.adjustmentsTotal)}
                </dd>
              </div>
            </dl>
          </div>
        )}
      />

      {totals && totals.employees > 0 && (
        <dl
          className="grid grid-cols-2 gap-3 rounded-xl border bg-muted/30 p-4 text-sm sm:grid-cols-5"
          aria-label="Totals for all matching employees"
        >
          <div>
            <dt className="text-xs text-muted-foreground">Totals ({totals.employees})</dt>
            <dd className="text-xs text-muted-foreground">all pages</dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">Base</dt>
            <dd className="font-medium tabular-nums">{formatPKR(totals.totalBase)}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">Deductions</dt>
            <dd className="font-medium text-destructive tabular-nums">{totals.totalDeductions > 0 ? `-${formatPKR(totals.totalDeductions)}` : formatPKR(0)}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">Adjustments</dt>
            <dd className="font-medium tabular-nums">{signed(totals.totalAdjustments)}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">Net pay</dt>
            <dd className="font-heading text-base font-semibold tabular-nums">{formatPKR(totals.totalNet)}</dd>
          </div>
        </dl>
      )}

      <PayrollBreakdownDialog periodId={openId} onClose={() => setOpenId(null)} />
      <PayrollActionDialogs target={confirm} onClose={() => setConfirm(null)} />
    </div>
  );
}
