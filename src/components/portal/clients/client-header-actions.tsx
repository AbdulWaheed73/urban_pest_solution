"use client";

import * as React from "react";
import { PencilIcon, PowerIcon, PowerOffIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ClientFormDialog } from "@/components/portal/clients/client-form-dialog";
import { ClientStatusDialog } from "@/components/portal/clients/client-status";
import type { ClientDetail } from "@/lib/portal/schemas/clients";

export function ClientHeaderActions({ client }: { client: ClientDetail }) {
  const [editOpen, setEditOpen] = React.useState(false);
  const [statusTarget, setStatusTarget] = React.useState<ClientDetail | null>(null);
  const active = client.status === "active";
  return (
    <>
      <Button variant="outline" onClick={() => setEditOpen(true)}>
        <PencilIcon data-icon="inline-start" />
        Edit
      </Button>
      <Button variant={active ? "outline" : "default"} onClick={() => setStatusTarget(client)}>
        {active ? <PowerOffIcon data-icon="inline-start" /> : <PowerIcon data-icon="inline-start" />}
        {active ? "Deactivate" : "Activate"}
      </Button>
      <ClientFormDialog open={editOpen} onOpenChange={setEditOpen} client={client} />
      <ClientStatusDialog client={statusTarget} onClose={() => setStatusTarget(null)} />
    </>
  );
}
