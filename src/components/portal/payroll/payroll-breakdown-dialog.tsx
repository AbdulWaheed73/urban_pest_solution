"use client";

import * as React from "react";
import { AlertTriangleIcon, PlusIcon, Trash2Icon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { EmptyState } from "@/components/portal/empty-state";
import { STATUS_META, UNMARKED_CHIP } from "@/components/portal/attendance/attendance-status";
import { monthLabel } from "@/components/portal/attendance/month-navigator";
import { useAddAdjustment, useDeleteAdjustment, usePayrollDetail } from "@/hooks/portal/use-payroll";
import { formatDate, formatDateTime, formatPKR } from "@/lib/portal/format";
import { adjustmentSchema, type PayrollDetail } from "@/lib/portal/schemas/payroll";
import { cn } from "@/lib/utils";
import { PayrollActionDialogs, type PayrollConfirmAction, type PayrollConfirmTarget } from "./payroll-action-dialogs";
import { PayrollStatusBadge } from "./payroll-status";

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

const signed = (n: number) => (n > 0 ? `+${formatPKR(n)}` : formatPKR(n));

function Stat({ label, value, tone }: { label: string; value: number; tone?: "destructive" }) {
  return (
    <div className="rounded-lg border bg-muted/30 px-3 py-2">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className={cn("font-heading text-lg font-semibold tabular-nums", tone === "destructive" && value > 0 && "text-destructive")}>
        {value}
      </dd>
    </div>
  );
}

function MiniCalendar({ days }: { days: PayrollDetail["days"] }) {
  if (days.length === 0) return null;
  const lead = (days[0].weekday + 6) % 7;
  return (
    <div className="grid grid-cols-7 gap-1 text-center" role="grid" aria-label="Attendance by day">
      {WEEKDAYS.map((w) => (
        <div key={w} className="pb-1 text-[11px] font-medium text-muted-foreground">
          {w}
        </div>
      ))}
      {Array.from({ length: lead }, (_, i) => (
        <div key={`lead-${i}`} />
      ))}
      {days.map((d) => {
        const meta = d.status ? STATUS_META[d.status] : null;
        const outside = !d.inEmployment;
        const title = outside
          ? `${formatDate(d.date)}: not employed`
          : `${formatDate(d.date)}: ${meta?.label ?? "Unmarked"}${d.source === "manual" ? " (manual)" : ""}${d.holiday ? `, ${d.holiday}` : ""}${d.note ? `. ${d.note}` : ""}`;
        return (
          <div
            key={d.date}
            title={title}
            aria-label={title}
            className={cn(
              "relative flex h-9 flex-col items-center justify-center rounded-md text-[11px] leading-none",
              outside ? "bg-muted/40 text-muted-foreground/40" : meta ? meta.chip : UNMARKED_CHIP,
            )}
          >
            <span className="font-medium tabular-nums">{Number(d.date.slice(8))}</span>
            {!outside && <span className="mt-0.5 text-[10px] opacity-80">{meta?.code ?? "-"}</span>}
            {d.source === "manual" && !outside && <span className="absolute top-1 right-1 size-1 rounded-full bg-current" aria-hidden />}
          </div>
        );
      })}
    </div>
  );
}

const PRESETS = [
  { label: "Bonus", sign: 1 },
  { label: "Advance recovery", sign: -1 },
] as const;

function AdjustmentForm({ periodId }: { periodId: string }) {
  const add = useAddAdjustment(periodId);
  const [label, setLabel] = React.useState("");
  const [amount, setAmount] = React.useState("");
  const [errors, setErrors] = React.useState<{ label?: string; amount?: string }>({});

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const raw = amount.replace(/[,\s]/g, "");
    const parsed = adjustmentSchema.safeParse({ label, amount: raw === "" || raw === "-" || raw === "+" ? NaN : Number(raw) });
    if (!parsed.success) {
      const f = parsed.error.flatten().fieldErrors;
      setErrors({ label: f.label?.[0], amount: f.amount?.[0] });
      return;
    }
    setErrors({});
    add.mutate(parsed.data, {
      onSuccess: () => {
        setLabel("");
        setAmount("");
      },
    });
  }

  return (
    <form onSubmit={submit} className="space-y-3 rounded-lg border bg-muted/20 p-3" noValidate>
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="text-xs text-muted-foreground">Presets</span>
        {PRESETS.map((p) => (
          <Button
            key={p.label}
            type="button"
            size="xs"
            variant="outline"
            onClick={() => {
              setLabel(p.label);
              const n = amount.replace(/[^\d]/g, "");
              setAmount(`${p.sign < 0 ? "-" : ""}${n}`);
            }}
          >
            {p.label}
          </Button>
        ))}
      </div>
      <div className="grid gap-3 sm:grid-cols-[1fr_10rem_auto] sm:items-start">
        <div className="space-y-1.5">
          <Label htmlFor="adj-label">Label</Label>
          <Input id="adj-label" value={label} maxLength={80} onChange={(e) => setLabel(e.target.value)} aria-invalid={!!errors.label} placeholder="e.g. Eid bonus" />
          {errors.label && <p className="text-xs text-destructive">{errors.label}</p>}
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="adj-amount">Amount (PKR, signed)</Label>
          <Input
            id="adj-amount"
            inputMode="numeric"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            aria-invalid={!!errors.amount}
            placeholder="5000 or -2000"
            className="tabular-nums"
          />
          {errors.amount && <p className="text-xs text-destructive">{errors.amount}</p>}
        </div>
        <Button type="submit" disabled={add.isPending} className="sm:mt-[1.625rem]">
          <PlusIcon /> Add
        </Button>
      </div>
    </form>
  );
}

function Body({ detail, onAction }: { detail: PayrollDetail; onAction: (a: PayrollConfirmAction) => void }) {
  const { period: p, days, adjustments, formulas } = detail;
  const del = useDeleteAdjustment(p.id);
  const inEmp = days.filter((d) => d.inEmployment);
  const offHoliday = inEmp.filter((d) => d.status === "off" || d.status === "holiday").length;
  const draft = p.status === "draft";

  return (
    <div className="space-y-6">
      {p.stale && (
        <div className="flex items-start gap-3 rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm" role="alert">
          <AlertTriangleIcon className="mt-0.5 size-4 shrink-0 text-destructive" aria-hidden />
          <div className="flex-1">
            <p className="font-medium text-destructive">Attendance changed after this period was finalized.</p>
            <p className="text-muted-foreground">The figures below are the frozen ones. Reopen to recompute.</p>
          </div>
          {p.status === "finalized" && (
            <Button size="sm" variant="outline" onClick={() => onAction("reopen")}>
              Reopen to recompute
            </Button>
          )}
        </div>
      )}

      <section aria-label="Formula" className="space-y-2 rounded-lg border bg-muted/30 p-4">
        <p className="font-mono text-sm leading-relaxed break-words tabular-nums">{formulas.net}</p>
        <p className="font-heading text-2xl font-semibold tabular-nums">{formatPKR(p.netPay)}</p>
        <p className="font-mono text-xs text-muted-foreground tabular-nums">{formulas.deduction}</p>
        <p className="font-mono text-xs text-muted-foreground tabular-nums">{formulas.dailyRate}</p>
        {formulas.note && <p className="text-xs text-destructive">{formulas.note}</p>}
      </section>

      <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">
        <Stat label="Calendar days" value={p.calendarDays} />
        <Stat label="Employed days" value={p.employedDays} />
        <Stat label="Working days" value={p.workingDays} />
        <Stat label="Present" value={p.presentDays} />
        <Stat label="Absent" value={p.absentDays} tone="destructive" />
        <Stat label="Leave" value={p.leaveDays} />
        <Stat label="Off / holiday" value={offHoliday} />
      </dl>

      <section className="space-y-2">
        <h3 className="text-sm font-medium">Days</h3>
        <MiniCalendar days={days} />
        <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
          {(["present", "absent", "leave", "off", "holiday"] as const).map((s) => (
            <li key={s} className="flex items-center gap-1.5">
              <span className={cn("inline-block size-3 rounded-sm", STATUS_META[s].chip)} aria-hidden />
              {STATUS_META[s].label}
            </li>
          ))}
        </ul>
      </section>

      <section className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-medium">
            Adjustments <span className="font-normal text-muted-foreground tabular-nums">({signed(p.adjustmentsTotal)})</span>
          </h3>
          {!draft && <Badge variant="secondary">Locked</Badge>}
        </div>
        {adjustments.length === 0 ? (
          <p className="rounded-lg border border-dashed p-3 text-sm text-muted-foreground">No adjustments.</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Label</TableHead>
                <TableHead className="hidden sm:table-cell">Added</TableHead>
                <TableHead className="text-right">Amount</TableHead>
                {draft && <TableHead className="w-10" />}
              </TableRow>
            </TableHeader>
            <TableBody>
              {adjustments.map((a) => (
                <TableRow key={a.id}>
                  <TableCell className="font-medium">{a.label}</TableCell>
                  <TableCell className="hidden text-muted-foreground sm:table-cell">{formatDateTime(a.createdAt)}</TableCell>
                  <TableCell className={cn("text-right tabular-nums", a.amount < 0 && "text-destructive")}>{signed(a.amount)}</TableCell>
                  {draft && (
                    <TableCell>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        aria-label={`Delete adjustment ${a.label}`}
                        disabled={del.isPending}
                        onClick={() => del.mutate(a.id)}
                      >
                        <Trash2Icon />
                      </Button>
                    </TableCell>
                  )}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
        {draft && <AdjustmentForm periodId={p.id} />}
      </section>
      {p.paidAt && <p className="text-xs text-muted-foreground">Paid {formatDateTime(p.paidAt)}{p.note ? `. ${p.note}` : ""}</p>}
    </div>
  );
}

/** Full explanation of one period: formula, day list, adjustments, and the status actions. */
export function PayrollBreakdownDialog({ periodId, onClose }: { periodId: string | null; onClose: () => void }) {
  const query = usePayrollDetail(periodId);
  const [confirm, setConfirm] = React.useState<PayrollConfirmTarget | null>(null);
  const d = query.data && query.data.period.id === periodId ? query.data : null;

  function request(action: PayrollConfirmAction) {
    if (!d) return;
    setConfirm({
      action,
      periodId: d.period.id,
      employeeName: d.employee.fullName,
      year: d.period.year,
      month: d.period.month,
      netPay: d.period.netPay,
      stale: d.period.stale,
    });
  }

  const status = d?.period.status;
  const canFinalize = status === "draft";
  const finalizeBlocked = canFinalize && !d?.monthOver;

  return (
    <>
      <Dialog open={!!periodId} onOpenChange={(o) => !o && onClose()}>
        <DialogContent
          className={cn(
            "flex flex-col gap-0 p-0",
            "top-0 left-0 h-dvh max-h-dvh w-full max-w-none translate-x-0 translate-y-0 rounded-none",
            "sm:top-1/2 sm:left-1/2 sm:h-auto sm:max-h-[90dvh] sm:max-w-3xl sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-xl",
          )}
        >
          <DialogHeader className="border-b p-4 pr-12 md:px-6">
            <div className="flex flex-wrap items-center gap-2">
              <DialogTitle className="text-lg">{d ? d.employee.fullName : "Payroll breakdown"}</DialogTitle>
              {d && <PayrollStatusBadge status={d.period.status} stale={d.period.stale} />}
            </div>
            <DialogDescription>
              {d ? `${monthLabel(d.period.year, d.period.month)}${d.employee.designation ? ` · ${d.employee.designation}` : ""}` : "Loading"}
            </DialogDescription>
          </DialogHeader>
          <div className="min-h-0 flex-1 overflow-y-auto p-4 md:px-6">
            {query.isError ? (
              <EmptyState
                title="Could not load payroll"
                description={query.error.message}
                action={
                  <Button variant="outline" onClick={() => void query.refetch()}>
                    Retry
                  </Button>
                }
              />
            ) : !d ? (
              <div className="space-y-4" aria-busy="true">
                <Skeleton className="h-28 w-full" />
                <Skeleton className="h-16 w-full" />
                <Skeleton className="h-48 w-full" />
              </div>
            ) : (
              <Body detail={d} onAction={request} />
            )}
          </div>
          <div className="flex shrink-0 flex-col-reverse gap-2 border-t bg-muted/50 p-4 sm:flex-row sm:items-center sm:justify-end sm:rounded-b-xl md:px-6">
            {finalizeBlocked && (
              <p className="text-xs text-muted-foreground sm:mr-auto">Finalize becomes available once the month has ended.</p>
            )}
            <Button variant="outline" onClick={onClose}>
              Close
            </Button>
            {d && canFinalize && (
              <Button disabled={finalizeBlocked} onClick={() => request("finalize")}>
                Finalize
              </Button>
            )}
            {d && status === "finalized" && (
              <>
                <Button variant="outline" onClick={() => request("reopen")}>
                  Reopen
                </Button>
                <Button onClick={() => request("pay")}>Mark paid</Button>
              </>
            )}
          </div>
        </DialogContent>
      </Dialog>
      <PayrollActionDialogs target={confirm} onClose={() => setConfirm(null)} />
    </>
  );
}
