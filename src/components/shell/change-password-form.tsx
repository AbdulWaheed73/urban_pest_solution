"use client";

import { useActionState, useEffect, useRef } from "react";
import { Loader2Icon } from "lucide-react";
import { toast } from "sonner";
import { changePassword, type ChangePasswordState } from "@/lib/portal/actions/auth";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";

const initial: ChangePasswordState = {};

export function ChangePasswordForm() {
  const [state, action, pending] = useActionState(changePassword, initial);
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state.success) {
      toast.success("Password updated. Other devices were signed out.");
      formRef.current?.reset();
    }
  }, [state]);

  const fe = state.fieldErrors;
  return (
    <form ref={formRef} action={action} noValidate className="max-w-md">
      <FieldGroup>
        {state.error ? <FieldError>{state.error}</FieldError> : null}
        <Field data-invalid={fe?.currentPassword ? true : undefined}>
          <FieldLabel htmlFor="currentPassword">Current password</FieldLabel>
          <Input id="currentPassword" name="currentPassword" type="password" autoComplete="current-password" aria-invalid={fe?.currentPassword ? true : undefined} />
          <FieldError>{fe?.currentPassword}</FieldError>
        </Field>
        <Field data-invalid={fe?.newPassword ? true : undefined}>
          <FieldLabel htmlFor="newPassword">New password</FieldLabel>
          <Input id="newPassword" name="newPassword" type="password" autoComplete="new-password" aria-invalid={fe?.newPassword ? true : undefined} />
          <FieldError>{fe?.newPassword}</FieldError>
        </Field>
        <Field data-invalid={fe?.confirmPassword ? true : undefined}>
          <FieldLabel htmlFor="confirmPassword">Confirm new password</FieldLabel>
          <Input id="confirmPassword" name="confirmPassword" type="password" autoComplete="new-password" aria-invalid={fe?.confirmPassword ? true : undefined} />
          <FieldError>{fe?.confirmPassword}</FieldError>
        </Field>
        <Button type="submit" disabled={pending} className="w-fit">
          {pending ? <Loader2Icon className="animate-spin" /> : null}
          Update password
        </Button>
      </FieldGroup>
    </form>
  );
}
