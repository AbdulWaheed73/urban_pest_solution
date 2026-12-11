import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { MailIcon, MapPinIcon, PhoneIcon } from "lucide-react";
import { DetailSkeleton, SectionCard } from "@/components/portal";
import { ClientHeaderActions } from "@/components/portal/clients/client-header-actions";
import { ClientStatusBadge } from "@/components/portal/clients/client-status";
import { ClientTabs } from "@/components/portal/clients/client-tabs";
import { ContactsPanel } from "@/components/portal/clients/contacts/contacts-panel";
import { AssignmentsPanel } from "@/components/portal/assignments/assignments-panel";
import { SitesPanel } from "@/components/portal/clients/sites/sites-panel";
import { FinancePanel } from "@/components/portal/clients/finance/finance-panel";
import { DocumentsPanel } from "@/components/portal/documents/documents-panel";
import { LogoUploader } from "@/components/portal/clients/logo-uploader";
import { Card } from "@/components/ui/card";
import { requireUser } from "@/lib/portal/auth";
import { getClient } from "@/lib/portal/data/clients";
import { toPkDate } from "@/lib/portal/dates";
import { formatDate, formatDateTime } from "@/lib/portal/format";
import { idSchema } from "@/lib/portal/schemas/common";

type Props = { params: Promise<{ id: string }> };

async function load(id: string) {
  if (!idSchema.safeParse(id).success) return null;
  return getClient(id);
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const client = await load(id);
  return { title: client?.name ?? "Client" };
}

function Detail({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-0.5">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="text-sm break-words">{children}</dd>
    </div>
  );
}

const dash = <span className="text-muted-foreground">—</span>;

export default async function ClientDetailPage({ params }: Props) {
  const { id } = await params;
  await requireUser("admin", `/admin/clients/${id}`);
  const client = await load(id);
  if (!client) notFound();

  const profile = (
    <div className="grid gap-6 lg:grid-cols-2">
      <SectionCard title="Address">
        <dl className="space-y-4">
          <Detail label="Street address">{client.address}</Detail>
          <Detail label="City">{client.city}</Detail>
        </dl>
      </SectionCard>
      <SectionCard title="Notes" description="Internal only. Never shown to the client.">
        {client.notes ? (
          <p className="text-sm whitespace-pre-wrap">{client.notes}</p>
        ) : (
          <p className="text-sm text-muted-foreground">No notes yet.</p>
        )}
      </SectionCard>
      <SectionCard title="Record">
        <dl className="grid gap-4 sm:grid-cols-2">
          <Detail label="Created">{formatDateTime(client.createdAt)}</Detail>
          <Detail label="Last updated">{formatDateTime(client.updatedAt)}</Detail>
          <Detail label="Client ID">
            <code className="text-xs">{client.id}</code>
          </Detail>
        </dl>
      </SectionCard>
    </div>
  );

  return (
    <div className="space-y-6">
      <Card className="p-4 md:p-6">
        <div className="flex flex-col gap-5 md:flex-row md:items-start">
          <LogoUploader client={client} />
          <div className="min-w-0 flex-1 space-y-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="font-heading text-2xl font-semibold tracking-tight md:text-3xl">{client.name}</h1>
                  <ClientStatusBadge status={client.status} />
                </div>
                {client.legalName && <p className="text-sm text-muted-foreground">{client.legalName}</p>}
              </div>
              <div className="flex flex-wrap items-center gap-2 sm:shrink-0">
                <ClientHeaderActions client={client} />
              </div>
            </div>
            <dl className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <Detail label="City">
                <span className="inline-flex items-center gap-1.5">
                  <MapPinIcon className="size-3.5 text-muted-foreground" aria-hidden />
                  {client.city}
                </span>
              </Detail>
              <Detail label="Phone">
                {client.phone ? (
                  <a href={`tel:${client.phone}`} className="inline-flex items-center gap-1.5 hover:underline">
                    <PhoneIcon className="size-3.5 text-muted-foreground" aria-hidden />
                    {client.phone}
                  </a>
                ) : (
                  dash
                )}
              </Detail>
              <Detail label="Email">
                {client.email ? (
                  <a href={`mailto:${client.email}`} className="inline-flex items-center gap-1.5 hover:underline">
                    <MailIcon className="size-3.5 text-muted-foreground" aria-hidden />
                    {client.email}
                  </a>
                ) : (
                  dash
                )}
              </Detail>
              <Detail label="Client since">{formatDate(toPkDate(client.createdAt))}</Detail>
            </dl>
          </div>
        </div>
      </Card>
      <Suspense fallback={<DetailSkeleton />}>
        {/* Later tickets pass their panels here: contacts (A2), sites (A3), documents (A2), finance (A6), assignments (A5). */}
        <ClientTabs
          slots={{
            profile,
            contacts: <ContactsPanel clientId={client.id} />,
            sites: <SitesPanel clientId={client.id} />,
            assignments: <AssignmentsPanel context="client" clientId={client.id} />,
            documents: <DocumentsPanel ownerType="client" ownerId={client.id} />,
            finance: <FinancePanel clientId={client.id} />,
          }}
        />
      </Suspense>
    </div>
  );
}
