"use client";

import * as React from "react";
import Link from "next/link";
import { CalendarIcon, ChevronDownIcon, LinkIcon, MapPinIcon, PlusIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { RowActions, type RowActionItem } from "@/components/portal/data-table-column";
import { EmptyState } from "@/components/portal/empty-state";
import { SectionCard } from "@/components/portal/section-card";
import { useScopedAssignments, type AssignmentScope } from "@/hooks/portal/use-assignments";
import { formatDate } from "@/lib/portal/format";
import type { AssignmentRow } from "@/lib/portal/schemas/assignments";
import { AssignmentFormDialog } from "./assignment-form-dialog";
import { AssignmentStatusBadge, PersonCell } from "./assignment-parts";
import { useAssignmentActions } from "./use-assignment-actions";

export type AssignmentsPanelProps =
  | { context: "employee"; employeeId: string; clientId?: undefined }
  | { context: "client"; clientId: string; employeeId?: undefined };

export function formatRange(a: { startDate: string; endDate: string | null }): string {
  return a.endDate ? `${formatDate(a.startDate)} to ${formatDate(a.endDate)}` : `${formatDate(a.startDate)} onwards`;
}

function AssignmentCard({
  row,
  context,
  actions,
}: {
  row: AssignmentRow;
  context: "employee" | "client";
  actions: RowActionItem[];
}) {
  return (
    <Card className="gap-3 p-4">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          {context === "client" ? (
            <Link href={`/admin/employees/${row.employee.id}`} className="block min-w-0 hover:underline">
              <PersonCell person={row.employee} />
            </Link>
          ) : (
            <div className="min-w-0 space-y-1">
              <Link href={`/admin/clients/${row.client.id}?tab=sites`} className="block font-medium break-words hover:underline">
                {row.site.name}
              </Link>
              <p className="text-sm text-muted-foreground">{row.client.name}</p>
              <p className="flex items-start gap-1.5 text-xs text-muted-foreground">
                <MapPinIcon className="mt-0.5 size-3.5 shrink-0" aria-hidden />
                <span className="break-words">{row.site.address}</span>
              </p>
            </div>
          )}
          {context === "client" && (
            <p className="mt-2 flex items-start gap-1.5 text-xs text-muted-foreground">
              <MapPinIcon className="mt-0.5 size-3.5 shrink-0" aria-hidden />
              <span className="break-words">{row.site.name}</span>
            </p>
          )}
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <AssignmentStatusBadge status={row.status} />
          <RowActions items={actions} />
        </div>
      </div>
      <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
        <CalendarIcon className="size-3.5 shrink-0" aria-hidden />
        {formatRange(row)}
      </p>
      {row.notes && <p className="text-sm break-words whitespace-pre-wrap">{row.notes}</p>}
    </Card>
  );
}

function Group({
  title,
  rows,
  collapsible,
  renderCard,
}: {
  title: string;
  rows: AssignmentRow[];
  collapsible?: boolean;
  renderCard: (row: AssignmentRow) => React.ReactNode;
}) {
  const [open, setOpen] = React.useState(!collapsible);
  if (rows.length === 0) return null;
  return (
    <section className="space-y-3">
      {collapsible ? (
        <button
          type="button"
          className="flex w-full items-center gap-2 text-sm font-medium text-muted-foreground hover:text-foreground"
          aria-expanded={open}
          onClick={() => setOpen((o) => !o)}
        >
          <ChevronDownIcon className={`size-4 transition-transform ${open ? "" : "-rotate-90"}`} aria-hidden />
          {title} ({rows.length})
        </button>
      ) : (
        <h3 className="text-sm font-medium text-muted-foreground">
          {title} ({rows.length})
        </h3>
      )}
      {open && <div className="grid gap-4 md:grid-cols-2">{rows.map(renderCard)}</div>}
    </section>
  );
}

export function AssignmentsPanel(props: AssignmentsPanelProps) {
  const { context } = props;
  const ownerId = props.context === "employee" ? props.employeeId : props.clientId;
  // Stable identity: the dialog resets its form whenever `lock` changes.
  const scope = React.useMemo<AssignmentScope>(
    () => (context === "employee" ? { employeeId: ownerId } : { clientId: ownerId }),
    [context, ownerId],
  );
  const lock = scope;
  const query = useScopedAssignments(scope);
  const { actionsFor, dialogs } = useAssignmentActions();
  const [formOpen, setFormOpen] = React.useState(false);

  const assignButton = (
    <Button onClick={() => setFormOpen(true)}>
      <PlusIcon data-icon="inline-start" />
      Assign
    </Button>
  );

  const renderCard = (row: AssignmentRow) => (
    <AssignmentCard key={row.id} row={row} context={context} actions={actionsFor(row)} />
  );

  let body: React.ReactNode;
  if (query.isPending) {
    body = (
      <div className="grid gap-4 md:grid-cols-2">
        <Skeleton className="h-32 w-full" />
        <Skeleton className="h-32 w-full" />
      </div>
    );
  } else if (query.isError) {
    body = (
      <EmptyState
        title="Could not load assignments"
        description={query.error.message}
        action={
          <Button variant="outline" onClick={() => query.refetch()}>
            Retry
          </Button>
        }
      />
    );
  } else if (query.data.length === 0) {
    body = (
      <EmptyState
        icon={<LinkIcon />}
        title="No assignments yet"
        description={
          context === "employee"
            ? "Assign this employee to a site so they can check in."
            : "Assign staff to this client's sites so they can check in."
        }
        action={assignButton}
      />
    );
  } else {
    const rows = query.data;
    body = (
      <div className="space-y-6">
        <Group title="Active" rows={rows.filter((r) => r.status === "active")} renderCard={renderCard} />
        <Group title="Upcoming" rows={rows.filter((r) => r.status === "upcoming")} renderCard={renderCard} />
        <Group
          title="Ended and disabled"
          rows={rows.filter((r) => r.status === "ended" || r.status === "inactive")}
          collapsible
          renderCard={renderCard}
        />
      </div>
    );
  }

  return (
    <>
      <SectionCard
        title="Assignments"
        description={
          context === "employee"
            ? "Sites this employee is assigned to."
            : "Staff assigned to this client's sites."
        }
        actions={query.data && query.data.length > 0 ? assignButton : undefined}
      >
        {body}
      </SectionCard>
      <AssignmentFormDialog open={formOpen} onOpenChange={setFormOpen} lock={lock} />
      {dialogs}
    </>
  );
}
