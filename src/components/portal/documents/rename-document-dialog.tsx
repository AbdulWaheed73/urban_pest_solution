"use client";

import * as React from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { FormDialog } from "@/components/portal/form-dialog";
import { useRenameDocument } from "@/hooks/portal/use-documents";
import { ApiError } from "@/hooks/portal/use-list-query";
import { documentUpdateSchema, type DocumentItem } from "@/lib/portal/schemas/documents";

const FORM_ID = "rename-document-form";
type Values = { title: string };

export function RenameDocumentDialog({
  document,
  onClose,
}: {
  document: DocumentItem | null;
  onClose: () => void;
}) {
  const form = useForm<Values>({
    resolver: zodResolver(documentUpdateSchema),
    defaultValues: { title: document?.title ?? "" },
  });
  const { register, handleSubmit, reset, setError, formState } = form;
  const mutation = useRenameDocument();

  React.useEffect(() => {
    if (document) reset({ title: document.title });
  }, [document, reset]);

  const onSubmit = handleSubmit(async (values) => {
    if (!document) return;
    try {
      await mutation.mutateAsync({ id: document.id, title: values.title });
      onClose();
    } catch (err) {
      const message = err instanceof ApiError ? err.fields?.title?.[0] : undefined;
      if (message) setError("title", { type: "server", message });
      else toast.error(err instanceof Error ? err.message : "Could not rename document");
    }
  });

  return (
    <FormDialog
      open={document !== null}
      onOpenChange={(open) => (!open && !mutation.isPending ? onClose() : undefined)}
      title="Rename document"
      size="sm"
      footer={
        <>
          <Button type="button" variant="outline" disabled={mutation.isPending} onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form={FORM_ID} disabled={mutation.isPending}>
            {mutation.isPending && <Spinner />}
            Save
          </Button>
        </>
      }
    >
      <form id={FORM_ID} onSubmit={onSubmit} noValidate>
        <FieldGroup>
          <Field data-invalid={!!formState.errors.title}>
            <FieldLabel htmlFor="document-title">Title</FieldLabel>
            <Input
              id="document-title"
              autoComplete="off"
              aria-invalid={!!formState.errors.title}
              {...register("title")}
            />
            <FieldError errors={[formState.errors.title]} />
          </Field>
        </FieldGroup>
      </form>
    </FormDialog>
  );
}
