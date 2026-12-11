"use client";

import * as React from "react";
import {
  KeyRoundIcon,
  MailIcon,
  PencilIcon,
  PhoneIcon,
  PlusIcon,
  PowerIcon,
  PowerOffIcon,
  StarIcon,
  Trash2Icon,
  UsersIcon,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/portal/confirm-dialog";
import { EmptyState } from "@/components/portal/empty-state";
import { RowActions, type RowActionItem } from "@/components/portal/data-table-column";
import { SectionCard } from "@/components/portal/section-card";
import { CardGridSkeleton } from "@/components/portal/skeletons";
import {
  useContacts,
  useCreateOrResetLogin,
  useDeleteContact,
  useMakePrimaryContact,
  useToggleLogin,
} from "@/hooks/portal/use-contacts";
import type { ContactItem, ContactLoginStatus, LoginCredentials } from "@/lib/portal/schemas/contacts";
import { ContactFormDialog } from "./contact-form-dialog";
import { LoginDetailsDialog } from "./login-details-dialog";

const LOGIN_BADGE: Record<ContactLoginStatus, { label: string; variant: "outline" | "secondary" | "destructive"; className?: string }> = {
  none: { label: "No login", variant: "outline" },
  active: { label: "Login active", variant: "secondary", className: "bg-forest/10 text-forest" },
  disabled: { label: "Login disabled", variant: "destructive" },
};

export function ContactsPanel({ clientId }: { clientId: string }) {
  const query = useContacts(clientId);
  const makePrimary = useMakePrimaryContact(clientId);
  const remove = useDeleteContact(clientId);
  const loginMutation = useCreateOrResetLogin(clientId);
  const toggle = useToggleLogin(clientId);

  const [formOpen, setFormOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<ContactItem | undefined>(undefined);
  const [deleting, setDeleting] = React.useState<ContactItem | null>(null);
  const [resetting, setResetting] = React.useState<ContactItem | null>(null);
  const [credentials, setCredentials] = React.useState<LoginCredentials | null>(null);

  const contacts = query.data ?? [];

  function openAdd() {
    setEditing(undefined);
    setFormOpen(true);
  }

  async function runLogin(contact: ContactItem) {
    try {
      setCredentials(await loginMutation.mutateAsync(contact.id));
    } catch {
      // useApiMutation already toasted the error.
    }
  }

  function actionsFor(c: ContactItem): RowActionItem[] {
    const items: RowActionItem[] = [
      {
        label: "Edit",
        icon: <PencilIcon />,
        onClick: () => {
          setEditing(c);
          setFormOpen(true);
        },
      },
    ];
    if (!c.isPrimary) {
      items.push({ label: "Make primary", icon: <StarIcon />, onClick: () => makePrimary.mutate(c.id) });
    }
    if (c.login === "none") {
      items.push({ label: "Create login", icon: <KeyRoundIcon />, onClick: () => void runLogin(c) });
    } else {
      items.push({ label: "Reset password", icon: <KeyRoundIcon />, onClick: () => setResetting(c) });
      items.push(
        c.login === "active"
          ? {
              label: "Disable login",
              icon: <PowerOffIcon />,
              onClick: () => toggle.mutate({ contactId: c.id, active: false }),
            }
          : {
              label: "Enable login",
              icon: <PowerIcon />,
              onClick: () => toggle.mutate({ contactId: c.id, active: true }),
            },
      );
    }
    items.push({ label: "Delete", icon: <Trash2Icon />, destructive: true, onClick: () => setDeleting(c) });
    return items;
  }

  const addButton = (
    <Button onClick={openAdd}>
      <PlusIcon data-icon="inline-start" />
      Add contact
    </Button>
  );

  let body: React.ReactNode;
  if (query.isLoading) {
    body = <CardGridSkeleton />;
  } else if (query.isError) {
    body = (
      <EmptyState
        title="Could not load contacts"
        description={query.error.message}
        action={
          <Button variant="outline" onClick={() => void query.refetch()}>
            Retry
          </Button>
        }
      />
    );
  } else if (contacts.length === 0) {
    body = (
      <EmptyState
        icon={<UsersIcon />}
        title="No contacts yet"
        description="Add the people at this client, then give them a portal login."
        action={addButton}
      />
    );
  } else {
    body = (
      <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {contacts.map((c) => {
          const badge = LOGIN_BADGE[c.login];
          return (
            <li key={c.id}>
              <Card className="h-full gap-3 p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 space-y-0.5">
                    <p className="truncate font-medium">{c.name}</p>
                    {c.role && <p className="truncate text-sm text-muted-foreground">{c.role}</p>}
                  </div>
                  <RowActions items={actionsFor(c)} />
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {c.isPrimary && <Badge>Primary</Badge>}
                  <Badge variant={badge.variant} className={badge.className}>
                    {badge.label}
                  </Badge>
                </div>
                <div className="space-y-1.5 text-sm">
                  {c.phone ? (
                    <a href={`tel:${c.phone}`} className="flex items-center gap-2 hover:underline">
                      <PhoneIcon className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />
                      {c.phone}
                    </a>
                  ) : null}
                  {c.email ? (
                    <a href={`mailto:${c.email}`} className="flex items-center gap-2 break-all hover:underline">
                      <MailIcon className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />
                      {c.email}
                    </a>
                  ) : null}
                  {!c.phone && !c.email && <p className="text-muted-foreground">No phone or email</p>}
                </div>
              </Card>
            </li>
          );
        })}
      </ul>
    );
  }

  return (
    <>
      <SectionCard
        title="Contacts"
        description="Portal logins are created per contact. Each needs an email."
        actions={contacts.length > 0 ? addButton : undefined}
      >
        {body}
      </SectionCard>
      <ContactFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        clientId={clientId}
        contact={editing}
        isFirst={contacts.length === 0}
      />
      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(open) => !open && setDeleting(null)}
        title="Delete contact?"
        description={
          deleting?.userId
            ? `${deleting.name} will be removed and their portal login disabled.`
            : `${deleting?.name ?? "This contact"} will be removed.`
        }
        confirmLabel="Delete"
        destructive
        onConfirm={async () => {
          if (deleting) await remove.mutateAsync(deleting.id);
        }}
      />
      <ConfirmDialog
        open={resetting !== null}
        onOpenChange={(open) => !open && setResetting(null)}
        title="Reset password?"
        description={`A new temporary password is generated for ${resetting?.name ?? "this contact"} and every active session is signed out.`}
        confirmLabel="Reset password"
        onConfirm={async () => {
          if (resetting) setCredentials(await loginMutation.mutateAsync(resetting.id));
        }}
      />
      <LoginDetailsDialog credentials={credentials} onClose={() => setCredentials(null)} />
    </>
  );
}
