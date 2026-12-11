import { Suspense } from "react";
import { PageHeader, TableSkeleton } from "@/components/portal";
import { FinanceTabs } from "@/components/portal/finance/finance-tabs";
import { PayrollTable } from "@/components/portal/payroll/payroll-table";
import { ReceivablesTable } from "@/components/portal/finance/receivables-table";
import { requireUser } from "@/lib/portal/auth";

export const metadata = { title: "Finance" };

export default async function FinancePage() {
  await requireUser("admin", "/admin/finance");
  return (
    <div className="space-y-6">
      <PageHeader title="Finance" description="What clients owe, and what employees are paid." />
      <Suspense fallback={<TableSkeleton rows={8} cols={6} />}>
        <FinanceTabs slots={{ receivables: <ReceivablesTable />, payroll: <PayrollTable /> }} />
      </Suspense>
    </div>
  );
}
