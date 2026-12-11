"use client";

import * as React from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { FormDialog } from "@/components/portal/form-dialog";
import { DateField } from "@/components/portal/employees/date-field";
import { useLockedEmployee, useSaveAssignment, useSiteOptions } from "@/hooks/portal/use-assignments";
import { ApiError } from "@/hooks/portal/use-list-query";
import { todayPk } from "@/lib/portal/dates";
import {
  NOTES_MAX,
  assignmentSchema,
  type AssignmentFormInput,
  type AssignmentFormValues,
  type AssignmentRow,
  type SiteOption,
} from "@/lib/portal/schemas/assignments";
import type { PersonLike } from "./assignment-parts";
import { EmployeePicker, SitePicker } from "./assignment-pickers";

const FORM_ID = "assignment-form";

export type AssignmentLock = { employeeId: string } | { siteId: string } | { clientId: string };

function defaultsFor(a?: AssignmentRow, lock?: AssignmentLock): AssignmentFormInput {
  return {
    employeeId: a?.employee.id ?? (lock && "employeeId" in lock ? lock.employeeId : ""),
    siteId: a?.site.id ?? (lock && "siteId" in lock ? lock.siteId : ""),
    startDate: a?.startDate ?? todayPk(),
    endDate: a?.endDate ?? "",
    notes: a?.notes ?? "",
  };
}

const FIELD_NAMES = ["employeeId", "siteId", "startDate", "endDate", "notes"] as const;

export function AssignmentFormDialog({
  open,
  onOpenChange,
  assignment,
  lock,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Present = edit mode (dates and notes only; employee and site are fixed). */
  assignment?: AssignmentRow;
  /** Pre-fills and disables a picker (`clientId` restricts the site picker to that client's sites). */
  lock?: AssignmentLock;
}) {
  const form = useForm<AssignmentFormInput, unknown, AssignmentFormValues>({
    resolver: zodResolver(assignmentSchema),
    defaultValues: defaultsFor(assignment, lock),
  });
  const { control, register, handleSubmit, reset, setError, setValue, formState } = form;
  const mutation = useSaveAssignment(assignment?.id);

  // What the user picked this session. Locked and edit-mode values are derived below, not stored.
  const [pickedEmployee, setPickedEmployee] = React.useState<PersonLike | null>(null);
  const [pickedSite, setPickedSite] = React.useState<SiteOption | null>(null);
  const [wasOpen, setWasOpen] = React.useState(open);
  if (wasOpen !== open) {
    setWasOpen(open);
    if (open) {
      setPickedEmployee(null);
      setPickedSite(null);
    }
  }

  const lockedEmployeeId = lock && "employeeId" in lock ? lock.employeeId : undefined;
  const lockedSiteId = lock && "siteId" in lock ? lock.siteId : undefined;
  const lockedClientId = lock && "clientId" in lock ? lock.clientId : undefined;
  const lockedEmployee = useLockedEmployee(lockedEmployeeId, open);
  const lockedSite = useSiteOptions("", undefined, open && !!lockedSiteId, lockedSiteId);

  React.useEffect(() => {
    if (open) reset(defaultsFor(assignment, lock));
  }, [open, assignment, lock, reset]);

  const lockedEmployeeData = lockedEmployee.data;
  const employee: PersonLike | null = assignment
    ? assignment.employee
    : lockedEmployeeId
      ? lockedEmployeeData
        ? {
            id: lockedEmployeeData.id,
            fullName: lockedEmployeeData.fullName,
            photoKey: lockedEmployeeData.photoKey,
            designation: lockedEmployeeData.designation,
          }
        : null
      : pickedEmployee;
  const site: SiteOption | null = assignment
    ? { ...assignment.site, client: assignment.client }
    : lockedSiteId
      ? (lockedSite.data?.[0] ?? null)
      : pickedSite;

  const onSubmit = handleSubmit(async (values) => {
    try {
      await mutation.mutateAsync(
        assignment
          ? { startDate: values.startDate, endDate: values.endDate ?? null, notes: values.notes ?? null }
          : values,
      );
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
      toast.error(err instanceof Error ? err.message : "Could not save assignment");
    }
  });

  const e = formState.errors;
  const employeeLocked = !!assignment || !!lockedEmployeeId;
  const siteLocked = !!assignment || !!lockedSiteId;
  return (
    <FormDialog
      open={open}
      onOpenChange={(next) => (mutation.isPending ? undefined : onOpenChange(next))}
      title={assignment ? "Edit assignment" : "Assign employee to site"}
      description={
        assignment
          ? "Change the dates or notes. The employee and site are fixed."
          : "Pick who works where and from when. Leave the end date empty for an open-ended assignment."
      }
      footer={
        <>
          <Button type="button" variant="outline" disabled={mutation.isPending} onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="submit" form={FORM_ID} disabled={mutation.isPending}>
            {mutation.isPending && <Spinner />}
            {assignment ? "Save changes" : "Assign"}
          </Button>
        </>
      }
    >
      <form id={FORM_ID} onSubmit={onSubmit} noValidate>
        <FieldGroup>
          <Field data-invalid={!!e.employeeId}>
            <FieldLabel htmlFor="assignment-employee">Employee</FieldLabel>
            <EmployeePicker
              id="assignment-employee"
              value={employee}
              disabled={employeeLocked}
              invalid={!!e.employeeId}
              onChange={(v) => {
                setPickedEmployee(v);
                setValue("employeeId", v.id, { shouldValidate: true });
              }}
            />
            <FieldError errors={[e.employeeId]} />
          </Field>
          <Field data-invalid={!!e.siteId}>
            <FieldLabel htmlFor="assignment-site">Site</FieldLabel>
            <SitePicker
              id="assignment-site"
              value={site}
              disabled={siteLocked}
              invalid={!!e.siteId}
              clientId={lockedClientId}
              onChange={(v) => {
                setPickedSite(v);
                setValue("siteId", v.id, { shouldValidate: true });
              }}
            />
            <FieldError errors={[e.siteId]} />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Controller
              control={control}
              name="startDate"
              render={({ field }) => (
                <Field data-invalid={!!e.startDate}>
                  <FieldLabel htmlFor="assignment-start">Start date</FieldLabel>
                  <DateField
                    id="assignment-start"
                    value={field.value ?? ""}
                    onChange={field.onChange}
                    onBlur={field.onBlur}
                    invalid={!!e.startDate}
                  />
                  <FieldError errors={[e.startDate]} />
                </Field>
              )}
            />
            <Controller
              control={control}
              name="endDate"
              render={({ field }) => (
                <Field data-invalid={!!e.endDate}>
                  <FieldLabel htmlFor="assignment-end">End date (optional)</FieldLabel>
                  <DateField
                    id="assignment-end"
                    value={field.value ?? ""}
                    onChange={field.onChange}
                    onBlur={field.onBlur}
                    invalid={!!e.endDate}
                  />
                  <FieldError errors={[e.endDate]} />
                </Field>
              )}
            />
          </div>
          <Field data-invalid={!!e.notes}>
            <FieldLabel htmlFor="assignment-notes">Notes (optional)</FieldLabel>
            <Textarea
              id="assignment-notes"
              rows={3}
              maxLength={NOTES_MAX}
              placeholder="Shift timings, supervisor contact, access instructions…"
              aria-invalid={!!e.notes}
              {...register("notes")}
            />
            <FieldError errors={[e.notes]} />
          </Field>
        </FieldGroup>
      </form>
    </FormDialog>
  );
}
