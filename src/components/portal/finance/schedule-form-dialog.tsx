"use client";

import * as React from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { InputGroup, InputGroupAddon, InputGroupInput, InputGroupText } from "@/components/ui/input-group";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { FormDialog } from "@/components/portal/form-dialog";
import { DatePickerField } from "@/components/portal/finance/date-picker-field";
import { useSaveSchedule } from "@/hooks/portal/use-client-finance";
import { ApiError } from "@/hooks/portal/use-list-query";
import {
  scheduleSchema,
  type ScheduleFormInput,
  type ScheduleFormValues,
  type ScheduleItem,
} from "@/lib/portal/schemas/finance";

const FORM_ID = "schedule-form";
const FIELD_NAMES = ["title", "amount", "dueDate", "notes"] as const;

function defaultsFor(schedule?: ScheduleItem): Partial<ScheduleFormInput> {
  return {
    title: schedule?.title ?? "",
    amount: schedule?.amount,
    dueDate: schedule?.dueDate,
    notes: schedule?.notes ?? "",
  };
}

export function ScheduleFormDialog({
  open,
  onOpenChange,
  clientId,
  schedule,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  clientId: string;
  /** Present = edit mode. */
  schedule?: ScheduleItem;
}) {
  const form = useForm<ScheduleFormInput, unknown, ScheduleFormValues>({
    resolver: zodResolver(scheduleSchema),
    defaultValues: defaultsFor(schedule),
  });
  const { control, register, handleSubmit, reset, setError, formState } = form;
  const mutation = useSaveSchedule(clientId, schedule?.id);

  React.useEffect(() => {
    if (open) reset(defaultsFor(schedule));
  }, [open, schedule, reset]);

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
      toast.error(err instanceof Error ? err.message : "Could not save schedule");
    }
  });

  const e = formState.errors;
  return (
    <FormDialog
      open={open}
      onOpenChange={(next) => (mutation.isPending ? undefined : onOpenChange(next))}
      title={schedule ? "Edit schedule" : "Add schedule"}
      description="An instalment the client has agreed to pay, and when it is due."
      size="sm"
      footer={
        <>
          <Button type="button" variant="outline" disabled={mutation.isPending} onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="submit" form={FORM_ID} disabled={mutation.isPending}>
            {mutation.isPending && <Spinner />}
            {schedule ? "Save changes" : "Add schedule"}
          </Button>
        </>
      }
    >
      <form id={FORM_ID} onSubmit={onSubmit} noValidate>
        <FieldGroup>
          <Field data-invalid={!!e.title}>
            <FieldLabel htmlFor="schedule-title">Title</FieldLabel>
            <Input
              id="schedule-title"
              autoComplete="off"
              placeholder="e.g. December service fee"
              aria-invalid={!!e.title}
              {...register("title")}
            />
            <FieldError errors={[e.title]} />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field data-invalid={!!e.amount}>
              <FieldLabel htmlFor="schedule-amount">Amount</FieldLabel>
              <InputGroup>
                <InputGroupAddon>
                  <InputGroupText>PKR</InputGroupText>
                </InputGroupAddon>
                <InputGroupInput
                  id="schedule-amount"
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
              name="dueDate"
              render={({ field }) => (
                <Field data-invalid={!!e.dueDate}>
                  <FieldLabel htmlFor="schedule-due">Due date</FieldLabel>
                  <DatePickerField id="schedule-due" value={field.value} onChange={field.onChange} invalid={!!e.dueDate} />
                  <FieldError errors={[e.dueDate]} />
                </Field>
              )}
            />
          </div>
          <Controller
            control={control}
            name="notes"
            render={({ field }) => (
              <Field data-invalid={!!e.notes}>
                <FieldLabel htmlFor="schedule-notes">Notes (optional)</FieldLabel>
                <Textarea
                  id="schedule-notes"
                  rows={3}
                  aria-invalid={!!e.notes}
                  name={field.name}
                  ref={field.ref}
                  onBlur={field.onBlur}
                  onChange={field.onChange}
                  value={field.value ?? ""}
                />
                <FieldError errors={[e.notes]} />
              </Field>
            )}
          />
        </FieldGroup>
      </form>
    </FormDialog>
  );
}
