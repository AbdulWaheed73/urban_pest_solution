import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PhotoStamp, SectionCard } from "@/components/portal";
import { EmployeeAvatar } from "@/components/portal/employees/employee-avatar";
import { VisitActions } from "@/components/portal/visits/visit-actions";
import { VisitLocationCard } from "@/components/portal/visits/visit-location-card";
import {
  ConfirmationBadge,
  VerificationBadge,
  VisitStatusBadge,
} from "@/components/portal/visits/visit-status";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { requireUser } from "@/lib/portal/auth";
import { getVisitAdmin, type VisitEventDetail } from "@/lib/portal/data/visits-admin";
import { getDb } from "@/lib/portal/db";
import { formatDate, formatDateTime, formatDuration } from "@/lib/portal/format";
import { idSchema } from "@/lib/portal/schemas/common";

type Props = { params: Promise<{ id: string }> };

async function load(id: string) {
  if (!idSchema.safeParse(id).success) return null;
  return getVisitAdmin(getDb(), id);
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const detail = await load(id);
  return { title: detail ? `${detail.employee.fullName} at ${detail.site.name}` : "Visit" };
}

const AUDIT_LABEL: Record<string, string> = {
  "visit.approved": "Approved",
  "visit.rejected": "Rejected",
  "visit.noted": "Note saved",
};

function PhotoSlot({
  event,
  title,
  site,
  employee,
  caption,
}: {
  event: VisitEventDetail | null;
  title: string;
  site: string;
  employee: string;
  caption?: string;
}) {
  return (
    <div className="space-y-2">
      <p className="text-sm font-medium">{title}</p>
      {event?.photo ? (
        <PhotoStamp
          src={`/api/portal/photos/${event.photo.id}?size=full`}
          alt={`${title} photo at ${site}`}
          site={site}
          employee={employee}
          timeMs={event.serverTime}
          verdict={event.verdict}
        />
      ) : (
        <div className="flex aspect-[4/3] items-center justify-center rounded-xl bg-muted px-4 text-center text-sm text-muted-foreground">
          {event ? "Photo unavailable" : "No check-out yet"}
        </div>
      )}
      {caption && <p className="text-xs text-muted-foreground">{caption}</p>}
    </div>
  );
}

export default async function VisitDetailPage({ params }: Props) {
  const { id } = await params;
  await requireUser("admin", `/admin/visits/${id}`);
  const d = await load(id);
  if (!d) notFound();
  const { visit, site, client, employee } = d;
  const open = visit.status === "open";

  return (
    <div className="space-y-6">
      <Card className="p-4 md:p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="flex min-w-0 items-start gap-4">
            <EmployeeAvatar employee={employee} className="size-12" />
            <div className="min-w-0 space-y-2">
              <h1 className="font-heading text-2xl font-semibold tracking-tight md:text-3xl">
                <Link href={`/admin/employees/${employee.id}`} className="hover:underline">
                  {employee.fullName}
                </Link>
              </h1>
              <p className="text-sm text-muted-foreground">
                <Link href={`/admin/clients/${client.id}`} className="hover:underline">
                  {client.name}
                </Link>{" "}
                · {site.name} · {formatDate(visit.date)}
                {visit.durationMin !== null && !open && ` · ${formatDuration(visit.durationMin)}`}
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <VerificationBadge verification={visit.verification} />
                <ConfirmationBadge state={d.confirmation} />
                <VisitStatusBadge status={visit.status} />
              </div>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 lg:shrink-0">
            <VisitActions visitId={visit.id} verification={visit.verification} reviewNote={visit.reviewNote} />
          </div>
        </div>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <SectionCard title="Photos" description="Live camera photos with the site sticker in frame.">
          <div className="grid gap-4 sm:grid-cols-2">
            <PhotoSlot
              event={d.checkIn}
              title="Check-in"
              site={site.name}
              employee={employee.fullName}
              caption={d.singleEvent ? "Same photo as check-in (rejected on arrival)" : undefined}
            />
            {!d.singleEvent && (
              <PhotoSlot
                event={d.checkOut}
                title="Check-out"
                site={site.name}
                employee={employee.fullName}
                caption={!d.checkOut ? (open ? "Visit still in progress" : undefined) : undefined}
              />
            )}
          </div>
        </SectionCard>
        <VisitLocationCard site={site} checkIn={d.checkIn} checkOut={d.checkOut} />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <SectionCard title="Client confirmation" description="Responses from the client's portal.">
          {d.confirmations.length === 0 ? (
            <p className="text-sm text-muted-foreground">No response yet.</p>
          ) : (
            <ul className="space-y-3">
              {d.confirmations.map((c) => (
                <li key={c.id} className="space-y-1 rounded-lg border p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Badge variant={c.action === "dispute" ? "destructive" : "secondary"} className={c.action === "confirm" ? "bg-forest/10 text-forest" : undefined}>
                      {c.action === "dispute" ? "Disputed" : "Confirmed"}
                    </Badge>
                    <span className="text-xs text-muted-foreground">{formatDateTime(c.createdAt)}</span>
                  </div>
                  {c.note && <p className="text-sm whitespace-pre-wrap">{c.note}</p>}
                  <p className="text-xs text-muted-foreground">{c.byEmail ?? "Unknown user"}</p>
                </li>
              ))}
            </ul>
          )}
        </SectionCard>

        <SectionCard title="Review" description="Admin decision and history for this visit.">
          <div className="space-y-4">
            {visit.reviewNote ? (
              <p className="text-sm whitespace-pre-wrap">{visit.reviewNote}</p>
            ) : (
              <p className="text-sm text-muted-foreground">No review note.</p>
            )}
            {visit.reviewedAt && (
              <p className="text-xs text-muted-foreground">
                Reviewed by {visit.reviewedByEmail ?? "an admin"} on {formatDateTime(visit.reviewedAt)}
              </p>
            )}
            {!visit.reviewedAt && visit.verification === "flagged" && (
              <p className="text-xs text-muted-foreground">Awaiting review.</p>
            )}
            {d.audit.length > 0 && (
              <ul className="space-y-2 border-t pt-3" aria-label="Audit trail">
                {d.audit.map((a) => (
                  <li key={a.id} className="flex flex-wrap items-baseline justify-between gap-x-3 text-sm">
                    <span>
                      {AUDIT_LABEL[a.action] ?? a.action}
                      <span className="text-muted-foreground"> by {a.actorEmail ?? "system"}</span>
                    </span>
                    <span className="text-xs text-muted-foreground">{formatDateTime(a.createdAt)}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </SectionCard>
      </div>
    </div>
  );
}
