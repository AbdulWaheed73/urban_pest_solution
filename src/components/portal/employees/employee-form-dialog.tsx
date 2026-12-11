"use client";

import * as React from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { InputGroup, InputGroupAddon, InputGroupInput, InputGroupText } from "@/components/ui/input-group";
import { Spinner } from "@/components/ui/spinner";
import { FormDialog } from "@/components/portal/form-dialog";
import { DateField } from "@/components/portal/employees/date-field";
import { useSaveEmployee } from "@/hooks/portal/use-employees";
import { ApiError } from "@/hooks/portal/use-list-query";
import { todayPk } from "@/lib/portal/dates";
import {
  employeeSchema,
  formatCnicInput,
  type EmployeeDetail,
  type EmployeeFormInput,
  type EmployeeFormValues,
} from "@/lib/portal/schemas/employees";

const FORM_ID = "employee-form";

function defaultsFor(employee?: EmployeeDetail): EmployeeFormInput {
  return {
    fullName: employee?.fullName ?? "",
    phone: employee?.phone ?? "",
    cnic: employee?.cnic ?? "",
    designation: employee?.designation ?? "",
    joinedOn: employee?.joinedOn ?? todayPk(),
    endedOn: employee?.endedOn ?? "",
    // Unset until typed; the schema reports "Enter the monthly salary".
    baseSalary: employee?.baseSalary as number,
  };
}

const FIELD_NAMES = ["fullName", "phone", "cnic", "designation", "joinedOn", "endedOn", "baseSalary"] as const;

export function EmployeeFormDialog({
  open,
  onOpenChange,
  employee,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Present = edit mode. */
  employee?: EmployeeDetail;
  onSaved?: (employee: EmployeeDetail) => void;
}) {
  const form = useForm<EmployeeFormInput, unknown, EmployeeFormValues>({
    resolver: zodResolver(employeeSchema),
    defaultValues: defaultsFor(employee),
  });
  const { control, register, handleSubmit, reset, setError, formState } = form;
  const mutation = useSaveEmployee(employee?.id);

  React.useEffect(() => {
    if (open) reset(defaultsFor(employee));
  }, [open, employee, reset]);

  const onSubmit = handleSubmit(async (values) => {
    try {
      const saved = await mutation.mutateAsync(values);
      onOpenChange(false);
      onSaved?.(saved);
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
      toast.error(err instanceof Error ? err.message : "Could not save employee");
    }
  });

  const e = formState.errors;
  return (
    <FormDialog
      open={open}
      onOpenChange={(next) => (mutation.isPending ? undefined : onOpenChange(next))}
      title={employee ? "Edit employee" : "New employee"}
      description={employee ? "Update this employee's profile." : "Add a member of staff to the portal."}
      footer={
        <>
          <Button type="button" variant="outline" disabled={mutation.isPending} onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="submit" form={FORM_ID} disabled={mutation.isPending}>
            {mutation.isPending && <Spinner />}
            {employee ? "Save changes" : "Create employee"}
          </Button>
        </>
      }
    >
      <form id={FORM_ID} onSubmit={onSubmit} noValidate>
        <FieldGroup>
          <Field data-invalid={!!e.fullName}>
            <FieldLabel htmlFor="employee-name">Full name</FieldLabel>
            <Input id="employee-name" autoComplete="off" aria-invalid={!!e.fullName} {...register("fullName")} />
            <FieldError errors={[e.fullName]} />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field data-invalid={!!e.phone}>
              <FieldLabel htmlFor="employee-phone">Phone</FieldLabel>
              <Input
                id="employee-phone"
                type="tel"
                inputMode="tel"
                autoComplete="off"
                aria-invalid={!!e.phone}
                {...register("phone")}
              />
              <FieldError errors={[e.phone]} />
            </Field>
            <Controller
              control={control}
              name="cnic"
              render={({ field }) => (
                <Field data-invalid={!!e.cnic}>
                  <FieldLabel htmlFor="employee-cnic">CNIC (optional)</FieldLabel>
                  <Input
                    id="employee-cnic"
                    inputMode="numeric"
                    autoComplete="off"
                    placeholder="35202-1234567-1"
                    aria-invalid={!!e.cnic}
                    name={field.name}
                    ref={field.ref}
                    onBlur={field.onBlur}
                    value={field.value ?? ""}
                    onChange={(ev) => field.onChange(formatCnicInput(ev.target.value))}
                  />
                  <FieldError errors={[e.cnic]} />
                </Field>
              )}
            />
          </div>
          <Field data-invalid={!!e.designation}>
            <FieldLabel htmlFor="employee-designation">Designation (optional)</FieldLabel>
            <Input
              id="employee-designation"
              autoComplete="off"
              placeholder="e.g. Pest control technician"
              aria-invalid={!!e.designation}
              {...register("designation")}
            />
            <FieldError errors={[e.designation]} />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Controller
              control={control}
              name="joinedOn"
              render={({ field }) => (
                <Field data-invalid={!!e.joinedOn}>
                  <FieldLabel htmlFor="employee-joined">Joined on</FieldLabel>
                  <DateField
                    id="employee-joined"
                    value={field.value ?? ""}
                    onChange={field.onChange}
                    onBlur={field.onBlur}
                    invalid={!!e.joinedOn}
                  />
                  <FieldError errors={[e.joinedOn]} />
                </Field>
              )}
            />
            <Controller
              control={control}
              name="endedOn"
              render={({ field }) => (
                <Field data-invalid={!!e.endedOn}>
                  <FieldLabel htmlFor="employee-ended">Ended on (optional)</FieldLabel>
                  <DateField
                    id="employee-ended"
                    value={field.value ?? ""}
                    onChange={field.onChange}
                    onBlur={field.onBlur}
                    invalid={!!e.endedOn}
                  />
                  <FieldError errors={[e.endedOn]} />
                </Field>
              )}
            />
          </div>
          <Controller
            control={control}
            name="baseSalary"
            render={({ field }) => (
              <Field data-invalid={!!e.baseSalary}>
                <FieldLabel htmlFor="employee-salary">Monthly base salary</FieldLabel>
                <InputGroup>
                  <InputGroupAddon align="inline-start">
                    <InputGroupText>PKR</InputGroupText>
                  </InputGroupAddon>
                  <InputGroupInput
                    id="employee-salary"
                    inputMode="numeric"
                    autoComplete="off"
                    placeholder="45000"
                    aria-invalid={!!e.baseSalary}
                    name={field.name}
                    ref={field.ref}
                    onBlur={field.onBlur}
                    value={typeof field.value === "number" && !Number.isNaN(field.value) ? String(field.value) : ""}
                    onChange={(ev) => {
                      const digits = ev.target.value.replace(/\D/g, "");
                      field.onChange(digits === "" ? undefined : Number(digits));
                    }}
                  />
                </InputGroup>
                <FieldDescription>Whole rupees. Used for payroll: deductions are base ÷ days in the month.</FieldDescription>
                <FieldError errors={[e.baseSalary]} />
              </Field>
            )}
          />
        </FieldGroup>
      </form>
    </FormDialog>
  );
}
