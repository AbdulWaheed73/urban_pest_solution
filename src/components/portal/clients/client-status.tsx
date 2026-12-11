"use client";

import { Badge } from "@/components/ui/badge";
import { ConfirmDialog } from "@/components/portal/confirm-dialog";
import { useSetClientStatus } from "@/hooks/portal/use-clients";
import type { ClientStatus } from "@/lib/portal/schemas/clients";

export const CLIENT_STATUS_BADGE = {
  active: { label: "Active", variant: "default" as const, className: "bg-forest text-white" },
  inactive: { label: "Inactive", variant: "secondary" as const },
};

export function ClientStatusBadge({ status }: { status: ClientStatus }) {
  const style = CLIENT_STATUS_BADGE[status];
  return (
    <Badge variant={style.variant} className={"className" in style ? style.className : undefined}>
      {style.label}
    </Badge>
  );
}

/** Confirm dialog that flips a client between active and inactive. `client` null = closed. */
export function ClientStatusDialog({
  client,
  onClose,
}: {
  client: { id: string; name: string; status: ClientStatus } | null;
  onClose: () => void;
}) {
  const mutation = useSetClientStatus();
  const next: ClientStatus = client?.status === "active" ? "inactive" : "active";
  const deactivating = next === "inactive";
  return (
    <ConfirmDialog
      open={client !== null}
      onOpenChange={(open) => !open && onClose()}
      title={deactivating ? "Deactivate client?" : "Activate client?"}
      description={
        deactivating
          ? `${client?.name ?? "This client"} will be marked inactive. Their data is kept and you can activate them again at any time.`
          : `${client?.name ?? "This client"} will be marked active again.`
      }
      confirmLabel={deactivating ? "Deactivate" : "Activate"}
      destructive={deactivating}
      onConfirm={async () => {
        if (!client) return;
        await mutation.mutateAsync({ id: client.id, status: next });
      }}
    />
  );
}
