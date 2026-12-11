"use client";

import { Badge } from "@/components/ui/badge";
import { ConfirmDialog } from "@/components/portal/confirm-dialog";
import { useSetEmployeeStatus } from "@/hooks/portal/use-employees";
import type { EmployeeStatus } from "@/lib/portal/schemas/employees";

export const EMPLOYEE_STATUS_BADGE = {
  active: { label: "Active", variant: "default" as const, className: "bg-forest text-white" },
  inactive: { label: "Inactive", variant: "secondary" as const },
};

export function EmployeeStatusBadge({ status }: { status: EmployeeStatus }) {
  const style = EMPLOYEE_STATUS_BADGE[status];
  return (
    <Badge variant={style.variant} className={"className" in style ? style.className : undefined}>
      {style.label}
    </Badge>
  );
}

/** Confirm dialog that flips an employee between active and inactive. `employee` null = closed. */
export function EmployeeStatusDialog({
  employee,
  onClose,
}: {
  employee: { id: string; fullName: string; status: EmployeeStatus } | null;
  onClose: () => void;
}) {
  const mutation = useSetEmployeeStatus();
  const next: EmployeeStatus = employee?.status === "active" ? "inactive" : "active";
  const deactivating = next === "inactive";
  const name = employee?.fullName ?? "This employee";
  return (
    <ConfirmDialog
      open={employee !== null}
      onOpenChange={(open) => !open && onClose()}
      title={deactivating ? "Deactivate employee?" : "Activate employee?"}
      description={
        deactivating
          ? `${name} will be marked inactive, today is recorded as their last day if none is set, and their login (if any) is disabled and signed out. Records are kept.`
          : `${name} will be marked active again, their end date is cleared and their login (if any) is re-enabled.`
      }
      confirmLabel={deactivating ? "Deactivate" : "Activate"}
      destructive={deactivating}
      onConfirm={async () => {
        if (!employee) return;
        await mutation.mutateAsync({ id: employee.id, status: next });
      }}
    />
  );
}
