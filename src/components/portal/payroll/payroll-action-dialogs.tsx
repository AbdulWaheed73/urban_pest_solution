"use client";

import { ConfirmDialog } from "@/components/portal/confirm-dialog";
import { monthLabel } from "@/components/portal/attendance/month-navigator";
import { useFinalizePeriod, useMarkPaid, useReopenPeriod } from "@/hooks/portal/use-payroll";
import { formatPKR } from "@/lib/portal/format";

export type PayrollConfirmAction = "finalize" | "reopen" | "pay";

export interface PayrollConfirmTarget {
  action: PayrollConfirmAction;
  periodId: string;
  employeeName: string;
  year: number;
  month: number;
  netPay: number;
  stale: boolean;
}

/** The three status-changing confirmations, shared by the payroll table and the breakdown dialog. */
export function PayrollActionDialogs({
  target,
  onClose,
}: {
  target: PayrollConfirmTarget | null;
  onClose: () => void;
}) {
  const finalize = useFinalizePeriod();
  const reopen = useReopenPeriod();
  const pay = useMarkPaid();
  const t = target;
  const label = t ? `${t.employeeName}, ${monthLabel(t.year, t.month)}` : "";

  return (
    <>
      <ConfirmDialog
        open={t?.action === "finalize"}
        onOpenChange={(o) => !o && onClose()}
        title={`Finalize payroll for ${label}?`}
        description="Finalizing freezes these numbers. Attendance changes afterwards will mark it stale."
        confirmLabel="Finalize"
        onConfirm={async () => {
          if (t) await finalize.mutateAsync(t.periodId);
        }}
      />
      <ConfirmDialog
        open={t?.action === "reopen"}
        onOpenChange={(o) => !o && onClose()}
        title={`Reopen payroll for ${label}?`}
        description="This returns the period to draft and recomputes it from current attendance, so net pay may change. You will need to finalize it again."
        confirmLabel="Reopen"
        destructive
        onConfirm={async () => {
          if (t) await reopen.mutateAsync(t.periodId);
        }}
      />
      <ConfirmDialog
        open={t?.action === "pay"}
        onOpenChange={(o) => !o && onClose()}
        title={`Mark ${t ? formatPKR(t.netPay) : ""} as paid?`}
        description={`${label}. A paid period is locked and cannot be reopened; corrections go in the next period as an adjustment.${
          t?.stale ? " Attendance changed after this was finalized, so the frozen figure may be out of date. Consider reopening first." : ""
        }`}
        confirmLabel="Mark paid"
        onConfirm={async () => {
          if (t) await pay.mutateAsync({ id: t.periodId });
        }}
      />
    </>
  );
}
