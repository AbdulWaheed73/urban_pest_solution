"use client";

import * as React from "react";
import Link from "next/link";
import { MapPinIcon, PencilIcon, PlusIcon, PowerIcon, PowerOffIcon, QrCodeIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { ConfirmDialog } from "@/components/portal/confirm-dialog";
import { EmptyState } from "@/components/portal/empty-state";
import { SectionCard } from "@/components/portal/section-card";
import { SiteFormDialog } from "@/components/portal/clients/sites/site-form-dialog";
import { useSetSiteStatus, useSites } from "@/hooks/portal/use-sites";
import type { SiteListItem } from "@/lib/portal/schemas/sites";

function SiteCard({
  site,
  onEdit,
  onToggle,
}: {
  site: SiteListItem;
  onEdit: () => void;
  onToggle: () => void;
}) {
  return (
    <Card className="gap-3 p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0 space-y-1">
          <h3 className="font-medium break-words">{site.name}</h3>
          <p className="flex items-start gap-1.5 text-sm text-muted-foreground">
            <MapPinIcon className="mt-0.5 size-3.5 shrink-0" aria-hidden />
            <span className="break-words">{site.address}</span>
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {site.isActive ? (
            <Badge className="bg-forest text-white">Active</Badge>
          ) : (
            <Badge variant="secondary">Inactive</Badge>
          )}
          <Badge variant="outline">QR v{site.qrVersion}</Badge>
        </div>
      </div>
      <p className="text-xs text-muted-foreground">
        Radius {site.radiusM} m
        <span aria-hidden> · </span>
        {site.assignmentsCount} active {site.assignmentsCount === 1 ? "assignment" : "assignments"}
      </p>
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" size="sm" onClick={onEdit}>
          <PencilIcon data-icon="inline-start" />
          Edit
        </Button>
        <Button variant="outline" size="sm" onClick={onToggle}>
          {site.isActive ? <PowerOffIcon data-icon="inline-start" /> : <PowerIcon data-icon="inline-start" />}
          {site.isActive ? "Deactivate" : "Activate"}
        </Button>
        <Button variant="outline" size="sm" render={<Link href={`/admin/sites/${site.id}/qr`} />}>
          <QrCodeIcon data-icon="inline-start" />
          QR sticker
        </Button>
      </div>
    </Card>
  );
}

export function SitesPanel({ clientId }: { clientId: string }) {
  const query = useSites(clientId);
  const statusMutation = useSetSiteStatus(clientId);
  const [formOpen, setFormOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<SiteListItem | undefined>();
  const [toggleTarget, setToggleTarget] = React.useState<SiteListItem | null>(null);

  const openCreate = () => {
    setEditing(undefined);
    setFormOpen(true);
  };
  const openEdit = (site: SiteListItem) => {
    setEditing(site);
    setFormOpen(true);
  };

  const addButton = (
    <Button onClick={openCreate}>
      <PlusIcon data-icon="inline-start" />
      Add site
    </Button>
  );

  let body: React.ReactNode;
  if (query.isPending) {
    body = (
      <div className="grid gap-4 md:grid-cols-2">
        <Skeleton className="h-36 w-full" />
        <Skeleton className="h-36 w-full" />
      </div>
    );
  } else if (query.isError) {
    body = (
      <EmptyState
        title="Could not load sites"
        description={query.error.message}
        action={
          <Button variant="outline" onClick={() => query.refetch()}>
            Retry
          </Button>
        }
      />
    );
  } else if (query.data.length === 0) {
    body = (
      <EmptyState
        icon={<MapPinIcon />}
        title="No sites yet"
        description="Add the first location where this client's staff will check in."
        action={addButton}
      />
    );
  } else {
    body = (
      <div className="grid gap-4 md:grid-cols-2">
        {query.data.map((site) => (
          <SiteCard key={site.id} site={site} onEdit={() => openEdit(site)} onToggle={() => setToggleTarget(site)} />
        ))}
      </div>
    );
  }

  const deactivating = toggleTarget?.isActive ?? false;
  return (
    <>
      <SectionCard
        title="Sites"
        description="Locations where staff check in by scanning the site's QR sticker."
        actions={query.data && query.data.length > 0 ? addButton : undefined}
      >
        {body}
      </SectionCard>
      <SiteFormDialog open={formOpen} onOpenChange={setFormOpen} clientId={clientId} site={editing} />
      <ConfirmDialog
        open={toggleTarget !== null}
        onOpenChange={(open) => !open && setToggleTarget(null)}
        title={deactivating ? "Deactivate site?" : "Activate site?"}
        description={
          deactivating
            ? `${toggleTarget?.name ?? "This site"} will be marked inactive. History is kept and you can activate it again.`
            : `${toggleTarget?.name ?? "This site"} will be marked active again.`
        }
        confirmLabel={deactivating ? "Deactivate" : "Activate"}
        destructive={deactivating}
        onConfirm={async () => {
          if (!toggleTarget) return;
          await statusMutation.mutateAsync({ id: toggleTarget.id, isActive: !toggleTarget.isActive });
        }}
      />
    </>
  );
}
