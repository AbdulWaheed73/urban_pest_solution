"use client";

import * as React from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { InputGroup, InputGroupAddon, InputGroupInput, InputGroupText } from "@/components/ui/input-group";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { FormDialog } from "@/components/portal/form-dialog";
import { DatePickerField } from "@/components/portal/finance/date-picker-field";
import { useSavePayment } from "@/hooks/portal/use-client-finance";
import { ApiError } from "@/hooks/portal/use-list-query";
import { todayPk } from "@/lib/portal/dates";
import { formatDate, formatPKR } from "@/lib/portal/format";
import {
  PAYMENT_METHOD_LABELS,
  PAYMENT_METHOD_VALUES,
  paymentSchema,
  type PaymentFormInput,
  type PaymentFormValues,
  type PaymentItem,
  type ScheduleItem,
} from "@/lib/portal/schemas/finance";

const FORM_ID = "payment-form";
const NONE = "none";
const FIELD_NAMES = ["amount", "paidOn", "method", "scheduleId", "reference", "note"] as const;
const METHOD_ITEMS = PAYMENT_METHOD_VALUES.map((v) => ({ value: v, label: PAYMENT_METHOD_LABELS[v] }));

function defaultsFor(payment: PaymentItem | undefined, scheduleId: string | null | undefined): Partial<PaymentFormInput> {
  return {
    amount: payment?.amount,
    paidOn: payment?.paidOn ?? todayPk(),
    method: payment?.method ?? "bank",
    scheduleId: payment ? payment.scheduleId : (scheduleId ?? null),
    reference: payment?.reference ?? "",
    note: payment?.note ?? "",
  };
}

export function PaymentFormDialog({
  open,
  onOpenChange,
  clientId,
  schedules,
  payment,
  presetSchedule,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  clientId: string;
  schedules: ScheduleItem[];
  /** Present = edit mode. */
  payment?: PaymentItem;
  /** New payment pre-linked to this schedule, amount defaulting to what is left on it. */
  presetSchedule?: ScheduleItem;
}) {
  const form = useForm<PaymentFormInput, unknown, PaymentFormValues>({
    resolver: zodResolver(paymentSchema),
    defaultValues: defaultsFor(payment, presetSchedule?.id),
  });
  const { control, register, handleSubmit, reset, setError, formState } = form;
  const mutation = useSavePayment(clientId, payment?.id);

  React.useEffect(() => {
    if (!open) return;
    const defaults = defaultsFor(payment, presetSchedule?.id);
    if (!payment && presetSchedule) defaults.amount = Math.max(0, presetSchedule.amount - presetSchedule.paid) || undefined;
    reset(defaults);
  }, [open, payment, presetSchedule, reset]);

  const scheduleItems = React.useMemo(
    () => [
      { value: NONE, label: "Not linked to a schedule" },
      ...schedules.map((s) => ({ value: s.id, label: `${s.title} · ${formatDate(s.dueDate)} · ${formatPKR(s.amount)}` })),
    ],
    [schedules],
  );

  const onSubmit = handleSubmit(async (values) => {
    try {
      await mutation.mutateAsync(values);
      onOpenChange(false);
    } catch (err) {
      if (err instanceof ApiError && err.fields) {
        let mapped = false;
        for (const name of FIELD_NAMES) {
          const message = err.fields[name]?.[0];
          if (message) {
            setError(name, { type: "server", message });
            mapped = true;
          }
        }
        if (mapped) return;
      }
      toast.error(err instanceof Error ? err.message : "Could not save payment");
    }
  });

  const e = formState.errors;
  return (
    <FormDialog
      open={open}
      onOpenChange={(next) => (mutation.isPending ? undefined : onOpenChange(next))}
      title={payment ? "Edit payment" : "Record payment"}
      description="Money received from this client."
      size="sm"
      footer={
        <>
          <Button type="button" variant="outline" disabled={mutation.isPending} onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="submit" form={FORM_ID} disabled={mutation.isPending}>
            {mutation.isPending && <Spinner />}
            {payment ? "Save changes" : "Record payment"}
          </Button>
        </>
      }
    >
      <form id={FORM_ID} onSubmit={onSubmit} noValidate>
        <FieldGroup>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field data-invalid={!!e.amount}>
              <FieldLabel htmlFor="payment-amount">Amount</FieldLabel>
              <InputGroup>
                <InputGroupAddon>
                  <InputGroupText>PKR</InputGroupText>
                </InputGroupAddon>
                <InputGroupInput
                  id="payment-amount"
                  type="number"
                  inputMode="numeric"
                  min={1}
                  step={1}
                  aria-invalid={!!e.amount}
                  {...register("amount", { valueAsNumber: true })}
                />
              </InputGroup>
              <FieldError errors={[e.amount]} />
            </Field>
            <Controller
              control={control}
              name="paidOn"
              render={({ field }) => (
                <Field data-invalid={!!e.paidOn}>
                  <FieldLabel htmlFor="payment-date">Paid on</FieldLabel>
                  <DatePickerField
                    id="payment-date"
                    value={field.value}
                    onChange={field.onChange}
                    invalid={!!e.paidOn}
                    disabledAfter={todayPk()}
                  />
                  <FieldError errors={[e.paidOn]} />
                </Field>
              )}
            />
          </div>
          <Controller
            control={control}
            name="method"
            render={({ field }) => (
              <Field data-invalid={!!e.method}>
                <FieldLabel htmlFor="payment-method">Method</FieldLabel>
                <Select value={field.value} items={METHOD_ITEMS} onValueChange={(v) => field.onChange(v)}>
                  <SelectTrigger id="payment-method" className="w-full" aria-invalid={!!e.method}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {METHOD_ITEMS.map((i) => (
                      <SelectItem key={i.value} value={i.value}>
                        {i.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <FieldError errors={[e.method]} />
              </Field>
            )}
          />
          <Controller
            control={control}
            name="scheduleId"
            render={({ field }) => (
              <Field data-invalid={!!e.scheduleId}>
                <FieldLabel htmlFor="payment-schedule">Applies to</FieldLabel>
                <Select
                  value={field.value ?? NONE}
                  items={scheduleItems}
                  onValueChange={(v) => field.onChange(v === NONE ? null : v)}
                >
                  <SelectTrigger id="payment-schedule" className="w-full" aria-invalid={!!e.scheduleId}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {scheduleItems.map((i) => (
                      <SelectItem key={i.value} value={i.value}>
                        {i.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <FieldError errors={[e.scheduleId]} />
              </Field>
            )}
          />
          <Field data-invalid={!!e.reference}>
            <FieldLabel htmlFor="payment-reference">Reference (optional)</FieldLabel>
            <Input
              id="payment-reference"
              autoComplete="off"
              placeholder="Cheque no., transaction id"
              aria-invalid={!!e.reference}
              {...register("reference")}
            />
            <FieldError errors={[e.reference]} />
          </Field>
          <Controller
            control={control}
            name="note"
            render={({ field }) => (
              <Field data-invalid={!!e.note}>
                <FieldLabel htmlFor="payment-note">Note (optional)</FieldLabel>
                <Textarea
                  id="payment-note"
                  rows={2}
                  aria-invalid={!!e.note}
                  name={field.name}
                  ref={field.ref}
                  onBlur={field.onBlur}
                  onChange={field.onChange}
                  value={field.value ?? ""}
                />
                <FieldError errors={[e.note]} />
              </Field>
            )}
          />
        </FieldGroup>
      </form>
    </FormDialog>
  );
}
