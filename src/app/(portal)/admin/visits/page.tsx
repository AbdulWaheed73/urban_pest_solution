import { Suspense } from "react";
import { TableSkeleton } from "@/components/portal";
import { requireUser } from "@/lib/portal/auth";
import { VisitsTable } from "./visits-table";

export const metadata = { title: "Visits" };

export default async function VisitsPage() {
  await requireUser("admin", "/admin/visits");
  return (
    <Suspense fallback={<TableSkeleton rows={8} cols={7} />}>
      <VisitsTable />
    </Suspense>
  );
}
