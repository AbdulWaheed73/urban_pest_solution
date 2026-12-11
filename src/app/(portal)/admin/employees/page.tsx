import { Suspense } from "react";
import { requireUser } from "@/lib/portal/auth";
import { TableSkeleton } from "@/components/portal";
import { EmployeesTable } from "./employees-table";

export const metadata = { title: "Employees" };

export default async function EmployeesPage() {
  await requireUser("admin", "/admin/employees");
  return (
    <Suspense fallback={<TableSkeleton rows={8} cols={7} />}>
      <EmployeesTable />
    </Suspense>
  );
}
