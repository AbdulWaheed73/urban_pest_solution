import { Suspense } from "react";
import { requireUser } from "@/lib/portal/auth";
import { TableSkeleton } from "@/components/portal";
import { AssignmentsTable } from "./assignments-table";

export const metadata = { title: "Assignments" };

export default async function AssignmentsPage() {
  await requireUser("admin", "/admin/assignments");
  return (
    <Suspense fallback={<TableSkeleton rows={8} cols={7} />}>
      <AssignmentsTable />
    </Suspense>
  );
}
