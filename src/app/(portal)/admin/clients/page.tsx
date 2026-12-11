import { Suspense } from "react";
import { requireUser } from "@/lib/portal/auth";
import { TableSkeleton } from "@/components/portal";
import { ClientsTable } from "./clients-table";

export const metadata = { title: "Clients" };

export default async function ClientsPage() {
  await requireUser("admin", "/admin/clients");
  return (
    <Suspense fallback={<TableSkeleton rows={8} cols={6} />}>
      <ClientsTable />
    </Suspense>
  );
}
