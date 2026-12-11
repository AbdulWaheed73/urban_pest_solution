import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ImageOffIcon } from "lucide-react";
import { PageHeader, PhotoStamp, SectionCard } from "@/components/portal";
import { EmployeeAvatar } from "@/components/portal/client/employee-avatar";
import { VerificationBadge } from "@/components/portal/client/verification-badge";
import { ConfirmationCard } from "@/components/portal/client/visits/confirmation-card";
import { ConfirmationChip } from "@/components/portal/client/visits/confirmation-chip";
import { requireUser } from "@/lib/portal/auth";
import { formatClock } from "@/lib/portal/client-portal";
import { clientVisitExplanation } from "@/lib/portal/client-visits";
import { getClientVisit } from "@/lib/portal/data/client-visits";
import { getDb } from "@/lib/portal/db";
import { formatDate, formatDuration } from "@/lib/portal/format";
import { idSchema } from "@/lib/portal/schemas/common";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ id: string }> };

async function load(id: string) {
  const user = await requireUser("client");
  if (!user.clientId || !idSchema.safeParse(id).success) return null;
  return getClientVisit(getDb(), user.clientId, id);
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const v = await load(id);
  return { title: v ? `Visit at ${v.site.name}, ${formatDate(v.date)}` : "Visit" };
}

function Placeholder({ title, hint }: { title: string; hint: string }) {
  return (
    <div className="flex aspect-[4/3] flex-col items-center justify-center gap-2 rounded-xl border border-dashed bg-muted/40 p-4 text-center">
      <ImageOffIcon className="size-6 text-muted-foreground" aria-hidden />
      <p className="text-sm font-medium">{title}</p>
      <p className="text-xs text-muted-foreground">{hint}</p>
    </div>
  );
}

export default async function ClientVisitPage({ params }: Props) {
  const { id } = await params;
  const v = await load(id);
  if (!v) notFound();

  const photoSrc = (photoId: string) => `/api/portal/photos/${photoId}`;
  const explanation = clientVisitExplanation(v.verification);
  const name = v.employee.fullName;

  return (
    <div className="space-y-6">
      <PageHeader
        title={v.site.name}
        description={`${formatDate(v.date)} · ${v.site.address}`}
        breadcrumbs={[{ label: "Visits", href: "/client/visits" }, { label: formatDate(v.date) }]}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {v.isOpen ? (
              <span className="inline-flex items-center gap-1.5 text-sm font-medium text-forest">
                <span className="size-2 rounded-full bg-forest" aria-hidden /> On site now
              </span>
            ) : (
              <VerificationBadge verification={v.verification} />
            )}
            <ConfirmationChip confirmation={v.confirmation} isOpen={v.isOpen} />
          </div>
        }
      />

      <div className="flex items-center gap-3">
        <EmployeeAvatar employeeId={v.employee.id} name={name} hasPhoto={!!v.employee.photoKey} className="size-12" />
        <div className="min-w-0">
          <p className="truncate font-medium">{name}</p>
          {v.employee.designation && <p className="truncate text-sm text-muted-foreground">{v.employee.designation}</p>}
        </div>
      </div>

      {explanation && v.verification === "flagged" && (
        <p className="rounded-lg border border-amber/30 bg-amber/10 p-3 text-sm">{explanation}</p>
      )}

      <section aria-label="Photos" className="space-y-2">
        {v.singleEvent && v.inPhotoId ? (
          <div className="max-w-xl space-y-2">
            <PhotoStamp
              src={photoSrc(v.inPhotoId)}
              alt={`Photo taken on arrival at ${v.site.name}`}
              site={v.site.name}
              employee={name}
              timeMs={v.checkInAt ?? 0}
            />
            <p className="text-sm text-muted-foreground">Visit not accepted on arrival</p>
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            <figure className="space-y-2">
              <figcaption className="text-sm font-medium">Check-in</figcaption>
              {v.inPhotoId ? (
                <PhotoStamp
                  src={photoSrc(v.inPhotoId)}
                  alt={`Check-in photo at ${v.site.name}`}
                  site={v.site.name}
                  employee={name}
                  timeMs={v.checkInAt ?? 0}
                />
              ) : (
                <Placeholder title="No check-in photo" hint="This visit has no arrival photo." />
              )}
            </figure>
            <figure className="space-y-2">
              <figcaption className="text-sm font-medium">Check-out</figcaption>
              {v.outPhotoId ? (
                <PhotoStamp
                  src={photoSrc(v.outPhotoId)}
                  alt={`Check-out photo at ${v.site.name}`}
                  site={v.site.name}
                  employee={name}
                  timeMs={v.checkOutAt ?? 0}
                />
              ) : (
                <Placeholder
                  title="No check-out photo"
                  hint={v.isOpen ? "It will appear when the technician leaves." : "No departure photo was recorded."}
                />
              )}
            </figure>
          </div>
        )}
      </section>

      <SectionCard title="Visit details">
        <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <dt className="text-xs text-muted-foreground">Arrived</dt>
            <dd className="text-sm font-medium">{v.checkInAt !== null ? formatClock(v.checkInAt) : "—"}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">Left</dt>
            <dd className="text-sm font-medium">
              {v.checkOutAt !== null ? formatClock(v.checkOutAt) : v.isOpen ? "Still on site" : "—"}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">Duration</dt>
            <dd className="text-sm font-medium">
              {v.durationMin !== null && v.checkOutAt !== null ? formatDuration(v.durationMin) : "—"}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">Technician</dt>
            <dd className="text-sm font-medium">{name}</dd>
          </div>
        </dl>
        {v.verification === "rejected" && (
          <p className="mt-4 text-sm text-muted-foreground">This arrival was not accepted by our system. Our team has been notified.</p>
        )}
      </SectionCard>

      <ConfirmationCard visit={v} />
    </div>
  );
}
