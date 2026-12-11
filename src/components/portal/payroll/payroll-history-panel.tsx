"use client";

import * as React from "react";
import { WalletIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/portal/empty-state";
import { SectionCard } from "@/components/portal/section-card";
import { monthLabel } from "@/components/portal/attendance/month-navigator";
import { useEmployeePayroll } from "@/hooks/portal/use-payroll";
import { formatPKR } from "@/lib/portal/format";
import { cn } from "@/lib/utils";
import { PayrollBreakdownDialog } from "./payroll-breakdown-dialog";
import { PayrollStatusBadge } from "./payroll-status";

/** Employee detail "Payroll" tab: one row per month, newest first; a row opens the shared breakdown dialog. */
export function PayrollHistoryPanel({ employeeId }: { employeeId: string }) {
  const [page, setPage] = React.useState(1);
  const [openId, setOpenId] = React.useState<string | null>(null);
  const query = useEmployeePayroll(employeeId, page);
  const data = query.data;
  const totalPages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;

  let body: React.ReactNode;
  if (query.isError) {
    body = (
      <EmptyState
        title="Could not load payroll"
        description={query.error.message}
        action={
          <Button variant="outline" onClick={() => void query.refetch()}>
            Retry
          </Button>
        }
      />
    );
  } else if (!data) {
    body = (
      <div className="space-y-2" aria-busy="true">
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="h-10 w-full" />
        ))}
      </div>
    );
  } else if (data.items.length === 0) {
    body = <EmptyState icon={<WalletIcon />} title="No payroll yet" description="Months appear here once payroll is opened for this employee." />;
  } else {
    body = (
      <>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Month</TableHead>
              <TableHead className="text-right">Base</TableHead>
              <TableHead className="text-right">Absent</TableHead>
              <TableHead className="text-right">Deduction</TableHead>
              <TableHead className="text-right">Net pay</TableHead>
              <TableHead>Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {data.items.map((p) => (
              <TableRow
                key={p.id}
                role="link"
                tabIndex={0}
                className="cursor-pointer"
                onClick={() => setOpenId(p.id)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    setOpenId(p.id);
                  }
                }}
              >
                <TableCell className="font-medium">{monthLabel(p.year, p.month)}</TableCell>
                <TableCell className="text-right tabular-nums">{formatPKR(p.baseSalary)}</TableCell>
                <TableCell className={cn("text-right tabular-nums", p.absentDays > 0 && "font-medium text-destructive")}>{p.absentDays}</TableCell>
                <TableCell className="text-right tabular-nums">{p.deduction > 0 ? `-${formatPKR(p.deduction)}` : formatPKR(0)}</TableCell>
                <TableCell className="text-right font-semibold tabular-nums">{formatPKR(p.netPay)}</TableCell>
                <TableCell>
                  <PayrollStatusBadge status={p.status} stale={p.stale} />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        {totalPages > 1 && (
          <div className="mt-4 flex items-center justify-between text-sm">
            <span className="text-muted-foreground">
              Page {page} of {totalPages}
            </span>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
                Previous
              </Button>
              <Button variant="outline" size="sm" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>
                Next
              </Button>
            </div>
          </div>
        )}
      </>
    );
  }

  return (
    <>
      <SectionCard title="Payroll history" description="Net pay per month. Select a month to see exactly how it was calculated.">
        <div className="overflow-x-auto">{body}</div>
      </SectionCard>
      <PayrollBreakdownDialog periodId={openId} onClose={() => setOpenId(null)} />
    </>
  );
}
