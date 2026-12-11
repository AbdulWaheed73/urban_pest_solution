"use client";

import * as React from "react";
import { BanknoteIcon, CalendarClockIcon, PencilIcon, PlusIcon, ReceiptIcon, Trash2Icon, WalletIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  ConfirmDialog,
  EmptyState,
  RowActions,
  SectionCard,
  StatCard,
  type RowActionItem,
} from "@/components/portal";
import { PaymentFormDialog } from "@/components/portal/finance/payment-form-dialog";
import { PaymentMethodBadge, ScheduleStatusBadge } from "@/components/portal/finance/finance-status";
import { ScheduleFormDialog } from "@/components/portal/finance/schedule-form-dialog";
import { useClientFinance, useDeletePayment, useDeleteSchedule } from "@/hooks/portal/use-client-finance";
import { formatDate, formatPKR } from "@/lib/portal/format";
import type { PaymentItem, ScheduleItem } from "@/lib/portal/schemas/finance";
import { cn } from "@/lib/utils";

const dash = <span className="text-muted-foreground">—</span>;

export function FinancePanel({ clientId }: { clientId: string }) {
  const query = useClientFinance(clientId);
  const deleteSchedule = useDeleteSchedule(clientId);
  const deletePayment = useDeletePayment(clientId);

  const [scheduleDialog, setScheduleDialog] = React.useState<{ open: boolean; schedule?: ScheduleItem }>({ open: false });
  const [paymentDialog, setPaymentDialog] = React.useState<{
    open: boolean;
    payment?: PaymentItem;
    preset?: ScheduleItem;
  }>({ open: false });
  const [scheduleToDelete, setScheduleToDelete] = React.useState<ScheduleItem | null>(null);
  const [paymentToDelete, setPaymentToDelete] = React.useState<PaymentItem | null>(null);

  const data = query.data;
  const balance = data?.balance;
  const schedules = React.useMemo(() => data?.schedules ?? [], [data]);
  const payments = data?.payments ?? [];

  if (query.isError) {
    return (
      <EmptyState
        title="Could not load finance"
        description={query.error.message}
        action={
          <Button variant="outline" onClick={() => void query.refetch()}>
            Retry
          </Button>
        }
      />
    );
  }

  const scheduleActions = (s: ScheduleItem): RowActionItem[] => [
    { label: "Edit", icon: <PencilIcon />, onClick: () => setScheduleDialog({ open: true, schedule: s }) },
    ...(s.status === "paid"
      ? []
      : [{ label: "Record payment", icon: <BanknoteIcon />, onClick: () => setPaymentDialog({ open: true, preset: s }) }]),
    { label: "Delete", icon: <Trash2Icon />, destructive: true, onClick: () => setScheduleToDelete(s) },
  ];
  const paymentActions = (p: PaymentItem): RowActionItem[] => [
    { label: "Edit", icon: <PencilIcon />, onClick: () => setPaymentDialog({ open: true, payment: p }) },
    { label: "Delete", icon: <Trash2Icon />, destructive: true, onClick: () => setPaymentToDelete(p) },
  ];

  const loading = query.isPending;

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total due" value={formatPKR(balance?.totalDue ?? 0)} icon={<ReceiptIcon />} loading={loading} />
        <StatCard label="Paid" value={formatPKR(balance?.totalPaid ?? 0)} icon={<BanknoteIcon />} loading={loading} />
        <StatCard
          label="Outstanding"
          value={formatPKR(balance?.outstanding ?? 0)}
          icon={<WalletIcon />}
          hint={balance?.nextDue ? `Next: ${formatPKR(balance.nextDue.amount)} on ${formatDate(balance.nextDue.date)}` : undefined}
          loading={loading}
        />
        <StatCard
          label="Overdue"
          value={
            <span className={cn((balance?.overdueAmount ?? 0) > 0 && "text-destructive")}>
              {formatPKR(balance?.overdueAmount ?? 0)}
            </span>
          }
          icon={<CalendarClockIcon />}
          hint={
            balance && balance.overdueCount > 0
              ? `${balance.overdueCount} overdue ${balance.overdueCount === 1 ? "schedule" : "schedules"}`
              : "Nothing overdue"
          }
          loading={loading}
        />
      </div>

      <SectionCard
        title="Payment schedule"
        description="What this client has agreed to pay, and when."
        actions={
          <Button size="sm" onClick={() => setScheduleDialog({ open: true })}>
            <PlusIcon data-icon="inline-start" />
            Add schedule
          </Button>
        }
      >
        {loading ? (
          <Skeleton className="h-24 w-full" />
        ) : schedules.length === 0 ? (
          <EmptyState
            icon={<CalendarClockIcon />}
            title="No payment schedule yet"
            description="Add the instalments this client has agreed to pay."
          />
        ) : (
          <>
            <div className="hidden md:block">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Title</TableHead>
                    <TableHead>Due date</TableHead>
                    <TableHead className="text-right">Amount</TableHead>
                    <TableHead className="text-right">Paid</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="w-12">
                      <span className="sr-only">Actions</span>
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {schedules.map((s) => (
                    <TableRow key={s.id}>
                      <TableCell className="max-w-64">
                        <p className="truncate font-medium">{s.title}</p>
                        {s.notes && <p className="truncate text-xs text-muted-foreground">{s.notes}</p>}
                      </TableCell>
                      <TableCell>{formatDate(s.dueDate)}</TableCell>
                      <TableCell className="text-right tabular-nums">{formatPKR(s.amount)}</TableCell>
                      <TableCell className="text-right tabular-nums">{formatPKR(s.paid)}</TableCell>
                      <TableCell>
                        <ScheduleStatusBadge status={s.status} />
                      </TableCell>
                      <TableCell className="text-right">
                        <RowActions items={scheduleActions(s)} />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            <ul className="space-y-3 md:hidden">
              {schedules.map((s) => (
                <li key={s.id} className="space-y-2 rounded-lg border p-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate font-medium">{s.title}</p>
                      <p className="text-xs text-muted-foreground">Due {formatDate(s.dueDate)}</p>
                    </div>
                    <RowActions items={scheduleActions(s)} />
                  </div>
                  <div className="flex items-center justify-between gap-2 text-sm">
                    <span className="tabular-nums">
                      {formatPKR(s.paid)} <span className="text-muted-foreground">of {formatPKR(s.amount)}</span>
                    </span>
                    <ScheduleStatusBadge status={s.status} />
                  </div>
                </li>
              ))}
            </ul>
          </>
        )}
      </SectionCard>

      <SectionCard
        title="Payments"
        description="Money received, newest first."
        actions={
          <Button size="sm" variant="outline" onClick={() => setPaymentDialog({ open: true })}>
            <PlusIcon data-icon="inline-start" />
            Record payment
          </Button>
        }
      >
        {loading ? (
          <Skeleton className="h-24 w-full" />
        ) : payments.length === 0 ? (
          <EmptyState icon={<BanknoteIcon />} title="No payments recorded" description="Payments you record will be listed here." />
        ) : (
          <>
            <div className="hidden md:block">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Paid on</TableHead>
                    <TableHead className="text-right">Amount</TableHead>
                    <TableHead>Method</TableHead>
                    <TableHead>Reference</TableHead>
                    <TableHead>Schedule</TableHead>
                    <TableHead className="w-12">
                      <span className="sr-only">Actions</span>
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {payments.map((p) => (
                    <TableRow key={p.id}>
                      <TableCell>{formatDate(p.paidOn)}</TableCell>
                      <TableCell className="text-right tabular-nums">{formatPKR(p.amount)}</TableCell>
                      <TableCell>
                        <PaymentMethodBadge method={p.method} />
                      </TableCell>
                      <TableCell className="max-w-48 truncate">{p.reference ?? dash}</TableCell>
                      <TableCell className="max-w-56 truncate">{p.scheduleTitle ?? dash}</TableCell>
                      <TableCell className="text-right">
                        <RowActions items={paymentActions(p)} />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            <ul className="space-y-3 md:hidden">
              {payments.map((p) => (
                <li key={p.id} className="space-y-2 rounded-lg border p-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-medium tabular-nums">{formatPKR(p.amount)}</p>
                      <p className="text-xs text-muted-foreground">{formatDate(p.paidOn)}</p>
                    </div>
                    <RowActions items={paymentActions(p)} />
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                    <PaymentMethodBadge method={p.method} />
                    {p.reference && <span className="truncate">{p.reference}</span>}
                    {p.scheduleTitle && <span className="truncate">· {p.scheduleTitle}</span>}
                  </div>
                </li>
              ))}
            </ul>
          </>
        )}
      </SectionCard>

      <ScheduleFormDialog
        open={scheduleDialog.open}
        onOpenChange={(open) => !open && setScheduleDialog((s) => ({ ...s, open: false }))}
        clientId={clientId}
        schedule={scheduleDialog.schedule}
      />
      <PaymentFormDialog
        open={paymentDialog.open}
        onOpenChange={(open) => !open && setPaymentDialog((s) => ({ ...s, open: false }))}
        clientId={clientId}
        schedules={schedules}
        payment={paymentDialog.payment}
        presetSchedule={paymentDialog.preset}
      />
      <ConfirmDialog
        open={scheduleToDelete !== null}
        onOpenChange={(open) => !open && setScheduleToDelete(null)}
        title="Delete this schedule?"
        description={
          scheduleToDelete
            ? `"${scheduleToDelete.title}" (${formatPKR(scheduleToDelete.amount)}) will be removed. A schedule with payments linked to it cannot be deleted.`
            : ""
        }
        confirmLabel="Delete"
        destructive
        onConfirm={async () => {
          if (scheduleToDelete) await deleteSchedule.mutateAsync(scheduleToDelete.id);
        }}
      />
      <ConfirmDialog
        open={paymentToDelete !== null}
        onOpenChange={(open) => !open && setPaymentToDelete(null)}
        title="Delete this payment?"
        description={
          paymentToDelete
            ? `The ${formatPKR(paymentToDelete.amount)} payment from ${formatDate(paymentToDelete.paidOn)} will be removed and the balance recalculated.`
            : ""
        }
        confirmLabel="Delete"
        destructive
        onConfirm={async () => {
          if (paymentToDelete) await deletePayment.mutateAsync(paymentToDelete.id);
        }}
      />
    </div>
  );
}
