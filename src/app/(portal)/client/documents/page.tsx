import { PageHeader } from "@/components/portal";
import { ClientDocumentsTable } from "@/components/portal/client/documents/client-documents-table";
import { requireUser } from "@/lib/portal/auth";

export const dynamic = "force-dynamic";

export default async function ClientDocumentsPage() {
  await requireUser("client");
  return (
    <div className="space-y-6">
      <PageHeader title="Documents" description="Contracts, certificates and reports we've shared with you." />
      <ClientDocumentsTable />
    </div>
  );
}
