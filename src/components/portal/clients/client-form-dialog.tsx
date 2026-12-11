"use client";

import * as React from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { FormDialog } from "@/components/portal/form-dialog";
import { useSaveClient } from "@/hooks/portal/use-clients";
import { ApiError } from "@/hooks/portal/use-list-query";
import {
  clientSchema,
  type ClientDetail,
  type ClientFormInput,
  type ClientFormValues,
} from "@/lib/portal/schemas/clients";
import { toast } from "sonner";

const FORM_ID = "client-form";

function defaultsFor(client?: ClientDetail): ClientFormInput {
  return {
    name: client?.name ?? "",
    legalName: client?.legalName ?? "",
    address: client?.address ?? "",
    city: client?.city ?? "",
    phone: client?.phone ?? "",
    email: client?.email ?? "",
    notes: client?.notes ?? "",
  };
}

const FIELD_NAMES = ["name", "legalName", "address", "city", "phone", "email", "notes"] as const;

export function ClientFormDialog({
  open,
  onOpenChange,
  client,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Present = edit mode. */
  client?: ClientDetail;
  onSaved?: (client: ClientDetail) => void;
}) {
  const form = useForm<ClientFormInput, unknown, ClientFormValues>({
    resolver: zodResolver(clientSchema),
    defaultValues: defaultsFor(client),
  });
  const { control, register, handleSubmit, reset, setError, formState } = form;
  const mutation = useSaveClient(client?.id);

  React.useEffect(() => {
    if (open) reset(defaultsFor(client));
  }, [open, client, reset]);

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
      toast.error(err instanceof Error ? err.message : "Could not save client");
    }
  });

  const e = formState.errors;
  return (
    <FormDialog
      open={open}
      onOpenChange={(next) => (mutation.isPending ? undefined : onOpenChange(next))}
      title={client ? "Edit client" : "New client"}
      description={client ? "Update this client's profile." : "Add a customer company to the portal."}
      footer={
        <>
          <Button type="button" variant="outline" disabled={mutation.isPending} onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="submit" form={FORM_ID} disabled={mutation.isPending}>
            {mutation.isPending && <Spinner />}
            {client ? "Save changes" : "Create client"}
          </Button>
        </>
      }
    >
      <form id={FORM_ID} onSubmit={onSubmit} noValidate>
        <FieldGroup>
          <Field data-invalid={!!e.name}>
            <FieldLabel htmlFor="client-name">Name</FieldLabel>
            <Input id="client-name" autoComplete="off" aria-invalid={!!e.name} {...register("name")} />
            <FieldError errors={[e.name]} />
          </Field>
          <Field data-invalid={!!e.legalName}>
            <FieldLabel htmlFor="client-legal-name">Legal name (optional)</FieldLabel>
            <Input id="client-legal-name" autoComplete="off" aria-invalid={!!e.legalName} {...register("legalName")} />
            <FieldError errors={[e.legalName]} />
          </Field>
          <Field data-invalid={!!e.address}>
            <FieldLabel htmlFor="client-address">Address</FieldLabel>
            <Input id="client-address" autoComplete="off" aria-invalid={!!e.address} {...register("address")} />
            <FieldError errors={[e.address]} />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field data-invalid={!!e.city}>
              <FieldLabel htmlFor="client-city">City</FieldLabel>
              <Input id="client-city" autoComplete="off" aria-invalid={!!e.city} {...register("city")} />
              <FieldError errors={[e.city]} />
            </Field>
            <Field data-invalid={!!e.phone}>
              <FieldLabel htmlFor="client-phone">Phone (optional)</FieldLabel>
              <Input
                id="client-phone"
                type="tel"
                inputMode="tel"
                autoComplete="off"
                aria-invalid={!!e.phone}
                {...register("phone")}
              />
              <FieldError errors={[e.phone]} />
            </Field>
          </div>
          <Field data-invalid={!!e.email}>
            <FieldLabel htmlFor="client-email">Email (optional)</FieldLabel>
            <Input
              id="client-email"
              type="email"
              inputMode="email"
              autoComplete="off"
              aria-invalid={!!e.email}
              {...register("email")}
            />
            <FieldError errors={[e.email]} />
          </Field>
          <Controller
            control={control}
            name="notes"
            render={({ field }) => (
              <Field data-invalid={!!e.notes}>
                <FieldLabel htmlFor="client-notes">Notes (optional)</FieldLabel>
                <Textarea
                  id="client-notes"
                  rows={4}
                  aria-invalid={!!e.notes}
                  name={field.name}
                  ref={field.ref}
                  onBlur={field.onBlur}
                  onChange={field.onChange}
                  value={field.value ?? ""}
                />
                <FieldDescription>Internal only. Never shown to the client.</FieldDescription>
                <FieldError errors={[e.notes]} />
              </Field>
            )}
          />
        </FieldGroup>
      </form>
    </FormDialog>
  );
}
