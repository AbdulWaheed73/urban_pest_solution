"use client";

import * as React from "react";
import { KeyRoundIcon, PowerIcon, PowerOffIcon, SmartphoneIcon, SmartphoneNfcIcon } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { ConfirmDialog } from "@/components/portal/confirm-dialog";
import { EmptyState } from "@/components/portal/empty-state";
import { SectionCard } from "@/components/portal/section-card";
import { CardGridSkeleton } from "@/components/portal/skeletons";
import { LoginDetailsDialog } from "@/components/portal/clients/contacts/login-details-dialog";
import {
  useCreateOrResetEmployeeLogin,
  useEmployee,
  useResetEmployeeDevice,
  useToggleEmployeeLogin,
} from "@/hooks/portal/use-employees";
import { ApiError } from "@/hooks/portal/use-list-query";
import { formatDateTime } from "@/lib/portal/format";
import type { LoginCredentials } from "@/lib/portal/schemas/contacts";
import { emailSchema } from "@/lib/portal/schemas/common";
import type { EmployeeDetail } from "@/lib/portal/schemas/employees";

function Detail({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-0.5">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="text-sm break-words">{children}</dd>
    </div>
  );
}

export function AccountPanel({ employeeId, initial }: { employeeId: string; initial: EmployeeDetail }) {
  const query = useEmployee(employeeId, initial);
  const loginMutation = useCreateOrResetEmployeeLogin(employeeId);
  const toggle = useToggleEmployeeLogin(employeeId);
  const resetDevice = useResetEmployeeDevice(employeeId);

  const [email, setEmail] = React.useState("");
  const [emailError, setEmailError] = React.useState<string | null>(null);
  const [resetOpen, setResetOpen] = React.useState(false);
  const [deviceOpen, setDeviceOpen] = React.useState(false);
  const [credentials, setCredentials] = React.useState<LoginCredentials | null>(null);

  const employee = query.data;
  if (!employee) {
    if (query.isError) {
      return (
        <EmptyState
          title="Could not load account"
          description={query.error.message}
          action={
            <Button variant="outline" onClick={() => void query.refetch()}>
              Retry
            </Button>
          }
        />
      );
    }
    return <CardGridSkeleton />;
  }

  async function createLogin(ev: React.FormEvent) {
    ev.preventDefault();
    const parsed = emailSchema.safeParse(email);
    if (!parsed.success) {
      setEmailError("Enter a valid email address");
      return;
    }
    setEmailError(null);
    try {
      setCredentials(await loginMutation.mutateAsync({ email: parsed.data }));
      setEmail("");
    } catch (err) {
      if (err instanceof ApiError && err.fields?.email?.[0]) setEmailError(err.fields.email[0]);
      else toast.error(err instanceof Error ? err.message : "Could not create login");
    }
  }

  const loginBadge = !employee.hasLogin ? (
    <Badge variant="outline">No login</Badge>
  ) : employee.loginActive ? (
    <Badge variant="secondary" className="bg-forest/10 text-forest">
      Login active
    </Badge>
  ) : (
    <Badge variant="destructive">Login disabled</Badge>
  );

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <SectionCard
        title="Login"
        description="The employee signs in to the mobile app with this email and a temporary password."
        actions={loginBadge}
      >
        {employee.hasLogin ? (
          <div className="space-y-4">
            <dl className="grid gap-4 sm:grid-cols-2">
              <Detail label="Email">{employee.loginEmail}</Detail>
              <Detail label="Status">{employee.loginActive ? "Active" : "Disabled"}</Detail>
            </dl>
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" onClick={() => setResetOpen(true)}>
                <KeyRoundIcon data-icon="inline-start" />
                Reset password
              </Button>
              {employee.loginActive ? (
                <Button variant="outline" disabled={toggle.isPending} onClick={() => toggle.mutate(false)}>
                  <PowerOffIcon data-icon="inline-start" />
                  Disable login
                </Button>
              ) : (
                <Button variant="outline" disabled={toggle.isPending} onClick={() => toggle.mutate(true)}>
                  <PowerIcon data-icon="inline-start" />
                  Enable login
                </Button>
              )}
            </div>
          </div>
        ) : (
          <form onSubmit={createLogin} noValidate className="space-y-4">
            <Field data-invalid={!!emailError}>
              <FieldLabel htmlFor="employee-login-email">Login email</FieldLabel>
              <Input
                id="employee-login-email"
                type="email"
                inputMode="email"
                autoComplete="off"
                placeholder="name@example.com"
                aria-invalid={!!emailError}
                value={email}
                onChange={(ev) => setEmail(ev.target.value)}
              />
              {emailError && <FieldError>{emailError}</FieldError>}
            </Field>
            <Button type="submit" disabled={loginMutation.isPending}>
              {loginMutation.isPending ? <Spinner /> : <KeyRoundIcon data-icon="inline-start" />}
              Create login
            </Button>
          </form>
        )}
      </SectionCard>

      <SectionCard
        title="Device"
        description="Attendance is accepted from one registered phone. The first login binds it."
        actions={
          employee.deviceBound ? <Badge variant="secondary">Bound</Badge> : <Badge variant="outline">Not bound</Badge>
        }
      >
        {employee.deviceBound ? (
          <div className="space-y-4">
            <dl className="grid gap-4 sm:grid-cols-2">
              <Detail label="Bound at">{employee.deviceBoundAt ? formatDateTime(employee.deviceBoundAt) : "—"}</Detail>
              <Detail label="Device">
                <span className="inline-flex items-center gap-1.5">
                  <SmartphoneIcon className="size-3.5 text-muted-foreground" aria-hidden />
                  {employee.deviceLabel ?? "Unknown device"}
                </span>
              </Detail>
            </dl>
            <Button variant="outline" onClick={() => setDeviceOpen(true)}>
              <SmartphoneNfcIcon data-icon="inline-start" />
              Reset device
            </Button>
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">
            No phone is bound yet. It will bind on the employee&apos;s next successful login.
          </p>
        )}
      </SectionCard>

      <ConfirmDialog
        open={resetOpen}
        onOpenChange={setResetOpen}
        title="Reset password?"
        description={`A new temporary password is generated for ${employee.fullName} and every active session is signed out.`}
        confirmLabel="Reset password"
        onConfirm={async () => {
          try {
            setCredentials(await loginMutation.mutateAsync({}));
          } catch (err) {
            toast.error(err instanceof Error ? err.message : "Could not reset password");
            throw err;
          }
        }}
      />
      <ConfirmDialog
        open={deviceOpen}
        onOpenChange={setDeviceOpen}
        title="Reset device?"
        description={`${employee.fullName}'s registered phone is forgotten. Their next login will bind a new phone, and until then check-ins from the old phone are no longer recognised.`}
        confirmLabel="Reset device"
        destructive
        onConfirm={async () => {
          await resetDevice.mutateAsync();
        }}
      />
      <LoginDetailsDialog credentials={credentials} onClose={() => setCredentials(null)} />
    </div>
  );
}
