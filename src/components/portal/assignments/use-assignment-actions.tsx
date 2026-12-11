"use client";

import * as React from "react";
import { BanIcon, CalendarCheckIcon, PencilIcon, RotateCcwIcon, Trash2Icon } from "lucide-react";
import { ConfirmDialog } from "@/components/portal/confirm-dialog";
import type { RowActionItem } from "@/components/portal/data-table-column";
import {
  useDeleteAssignment,
  useEndAssignment,
  useSetAssignmentActive,
} from "@/hooks/portal/use-assignments";
import type { AssignmentRow } from "@/lib/portal/schemas/assignments";
import { AssignmentFormDialog } from "./assignment-form-dialog";

type Confirm = { kind: "end" | "disable" | "enable" | "delete"; row: AssignmentRow };

function copyFor(c: Confirm) {
  const who = `${c.row.employee.fullName} at ${c.row.site.name}`;
  switch (c.kind) {
    case "end":
      return { title: "End assignment today?", description: `${who} will end today. History is kept.`, label: "End today" };
    case "disable":
      return {
        title: "Disable assignment?",
        description: `${who} will stop counting as an active assignment. You can enable it again.`,
        label: "Disable",
      };
    case "enable":
      return { title: "Enable assignment?", description: `${who} will count as an assignment again.`, label: "Enable" };
    case "delete":
      return {
        title: "Delete assignment?",
        description: `${who} will be permanently removed. This only works if it has no visits.`,
        label: "Delete",
      };
  }
}

/** Edit / End today / Disable-Enable / Delete row actions plus their dialogs, shared by the panel and the table. */
export function useAssignmentActions(): {
  actionsFor: (row: AssignmentRow) => RowActionItem[];
  dialogs: React.ReactNode;
} {
  const endMutation = useEndAssignment();
  const activeMutation = useSetAssignmentActive();
  const deleteMutation = useDeleteAssignment();
  const [editing, setEditing] = React.useState<AssignmentRow | undefined>();
  const [confirm, setConfirm] = React.useState<Confirm | null>(null);

  const actionsFor = React.useCallback((row: AssignmentRow): RowActionItem[] => {
    const items: RowActionItem[] = [{ label: "Edit", icon: <PencilIcon />, onClick: () => setEditing(row) }];
    if (row.status === "active") {
      items.push({ label: "End today", icon: <CalendarCheckIcon />, onClick: () => setConfirm({ kind: "end", row }) });
    }
    items.push(
      row.isActive
        ? { label: "Disable", icon: <BanIcon />, onClick: () => setConfirm({ kind: "disable", row }) }
        : { label: "Enable", icon: <RotateCcwIcon />, onClick: () => setConfirm({ kind: "enable", row }) },
    );
    items.push({ label: "Delete", icon: <Trash2Icon />, destructive: true, onClick: () => setConfirm({ kind: "delete", row }) });
    return items;
  }, []);

  const copy = confirm ? copyFor(confirm) : null;
  const dialogs = (
    <>
      <AssignmentFormDialog
        open={editing !== undefined}
        onOpenChange={(open) => !open && setEditing(undefined)}
        assignment={editing}
      />
      <ConfirmDialog
        open={confirm !== null}
        onOpenChange={(open) => !open && setConfirm(null)}
        title={copy?.title ?? ""}
        description={copy?.description ?? ""}
        confirmLabel={copy?.label}
        destructive={confirm?.kind === "delete" || confirm?.kind === "disable"}
        onConfirm={async () => {
          if (!confirm) return;
          const { kind, row } = confirm;
          if (kind === "end") await endMutation.mutateAsync({ id: row.id });
          else if (kind === "delete") await deleteMutation.mutateAsync(row.id);
          else await activeMutation.mutateAsync({ id: row.id, isActive: kind === "enable" });
        }}
      />
    </>
  );
  return { actionsFor, dialogs };
}
