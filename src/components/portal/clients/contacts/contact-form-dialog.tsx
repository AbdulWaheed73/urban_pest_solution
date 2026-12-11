"use client";

import * as React from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { Switch } from "@/components/ui/switch";
import { FormDialog } from "@/components/portal/form-dialog";
import { useSaveContact } from "@/hooks/portal/use-contacts";
import { ApiError } from "@/hooks/portal/use-list-query";
import {
  contactSchema,
  type ContactFormInput,
  type ContactFormValues,
  type ContactItem,
} from "@/lib/portal/schemas/contacts";

const FORM_ID = "contact-form";
const FIELD_NAMES = ["name", "role", "phone", "email", "isPrimary"] as const;

function defaultsFor(contact?: ContactItem, isFirst?: boolean): ContactFormInput {
  return {
    name: contact?.name ?? "",
    role: contact?.role ?? "",
    phone: contact?.phone ?? "",
    email: contact?.email ?? "",
    isPrimary: contact?.isPrimary ?? !!isFirst,
  };
}

export function ContactFormDialog({
  open,
  onOpenChange,
  clientId,
  contact,
  isFirst,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  clientId: string;
  /** Present = edit mode. */
  contact?: ContactItem;
  /** True when the client has no contacts yet: the new one defaults to primary. */
  isFirst?: boolean;
}) {
  const form = useForm<ContactFormInput, unknown, ContactFormValues>({
    resolver: zodResolver(contactSchema),
    defaultValues: defaultsFor(contact, isFirst),
  });
  const { control, register, handleSubmit, reset, setError, formState } = form;
  const mutation = useSaveContact(clientId, contact?.id);

  React.useEffect(() => {
    if (open) reset(defaultsFor(contact, isFirst));
  }, [open, contact, isFirst, reset]);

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
      toast.error(err instanceof Error ? err.message : "Could not save contact");
    }
  });

  const e = formState.errors;
  return (
    <FormDialog
      open={open}
      onOpenChange={(next) => (mutation.isPending ? undefined : onOpenChange(next))}
      title={contact ? "Edit contact" : "Add contact"}
      description="People at the client who can be called, and optionally given a portal login."
      size="sm"
      footer={
        <>
          <Button type="button" variant="outline" disabled={mutation.isPending} onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="submit" form={FORM_ID} disabled={mutation.isPending}>
            {mutation.isPending && <Spinner />}
            {contact ? "Save changes" : "Add contact"}
          </Button>
        </>
      }
    >
      <form id={FORM_ID} onSubmit={onSubmit} noValidate>
        <FieldGroup>
          <Field data-invalid={!!e.name}>
            <FieldLabel htmlFor="contact-name">Name</FieldLabel>
            <Input id="contact-name" autoComplete="off" aria-invalid={!!e.name} {...register("name")} />
            <FieldError errors={[e.name]} />
          </Field>
          <Field data-invalid={!!e.role}>
            <FieldLabel htmlFor="contact-role">Role (optional)</FieldLabel>
            <Input
              id="contact-role"
              autoComplete="off"
              placeholder="e.g. Facility manager"
              aria-invalid={!!e.role}
              {...register("role")}
            />
            <FieldError errors={[e.role]} />
          </Field>
          <Field data-invalid={!!e.phone}>
            <FieldLabel htmlFor="contact-phone">Phone (optional)</FieldLabel>
            <Input
              id="contact-phone"
              type="tel"
              inputMode="tel"
              autoComplete="off"
              aria-invalid={!!e.phone}
              {...register("phone")}
            />
            <FieldError errors={[e.phone]} />
          </Field>
          <Field data-invalid={!!e.email}>
            <FieldLabel htmlFor="contact-email">Email (optional)</FieldLabel>
            <Input
              id="contact-email"
              type="email"
              inputMode="email"
              autoComplete="off"
              aria-invalid={!!e.email}
              {...register("email")}
            />
            <FieldDescription>Required to create a portal login.</FieldDescription>
            <FieldError errors={[e.email]} />
          </Field>
          <Controller
            control={control}
            name="isPrimary"
            render={({ field }) => (
              <Field orientation="horizontal">
                <Switch
                  id="contact-primary"
                  checked={!!field.value}
                  onCheckedChange={(v) => field.onChange(v)}
                  aria-label="Primary contact"
                />
                <FieldLabel htmlFor="contact-primary">Primary contact</FieldLabel>
              </Field>
            )}
          />
        </FieldGroup>
      </form>
    </FormDialog>
  );
}
