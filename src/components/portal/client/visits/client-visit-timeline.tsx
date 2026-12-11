import Link from "next/link";
import { ClockIcon } from "lucide-react";
import { EmployeeAvatar } from "@/components/portal/client/employee-avatar";
import { VerificationBadge } from "@/components/portal/client/verification-badge";
import { groupByDateKey, visitTimeRange } from "@/lib/portal/client-visits";
import type { ClientVisitRow } from "@/lib/portal/data/client-visits";
import { formatDate, formatDuration } from "@/lib/portal/format";
import { ConfirmationChip } from "./confirmation-chip";

/** Date-grouped, customer-friendly visit timeline (plain props; no admin jargon). */
export function ClientVisitTimeline({ visits }: { visits: ClientVisitRow[] }) {
  return (
    <div className="space-y-6">
      {groupByDateKey(visits).map((group) => (
        <section key={group.date} aria-label={formatDate(group.date)} className="space-y-2">
          <h2 className="text-sm font-semibold text-muted-foreground">{formatDate(group.date)}</h2>
          <ul className="space-y-2 border-l pl-4">
            {group.items.map((v) => (
              <li key={v.id} className="relative rounded-xl border bg-card transition-colors hover:bg-muted/40">
                <span
                  className="absolute top-1/2 -left-[21px] size-2.5 -translate-y-1/2 rounded-full border-2 border-background bg-forest"
                  aria-hidden
                />
                <Link
                  href={`/client/visits/${v.id}`}
                  className="flex items-center gap-3 rounded-xl p-3 outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                >
                  <span className="flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-muted">
                    {v.inPhotoId && (
                      // eslint-disable-next-line @next/next/no-img-element -- project rule: plain img, never next/image
                      <img
                        src={`/api/portal/photos/${v.inPhotoId}?size=thumb`}
                        alt={`Arrival photo at ${v.site.name}`}
                        loading="lazy"
                        className="size-full object-cover"
                      />
                    )}
                  </span>
                  <div className="min-w-0 flex-1 space-y-1">
                    <p className="truncate text-sm font-semibold">{v.site.name}</p>
                    <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                      <EmployeeAvatar
                        employeeId={v.employee.id}
                        name={v.employee.fullName}
                        hasPhoto={!!v.employee.photoKey}
                        className="size-5 ring-0 [&_*]:text-[9px]"
                      />
                      <span className="truncate">{v.employee.fullName}</span>
                    </p>
                    <p className="flex items-center gap-1 text-xs text-muted-foreground tabular-nums">
                      <ClockIcon className="size-3" aria-hidden />
                      {visitTimeRange(v.checkInAt, v.checkOutAt, v.isOpen)}
                      {v.durationMin !== null && v.checkOutAt !== null && <span>&middot; {formatDuration(v.durationMin)}</span>}
                    </p>
                    <div className="flex flex-wrap items-center gap-1.5 pt-0.5 sm:hidden">
                      {v.isOpen ? (
                        <span className="text-xs font-medium text-forest">On site now</span>
                      ) : (
                        <VerificationBadge verification={v.verification} />
                      )}
                      <ConfirmationChip confirmation={v.confirmation} isOpen={v.isOpen} />
                    </div>
                  </div>
                  <div className="hidden shrink-0 flex-col items-end gap-1.5 sm:flex">
                    {v.isOpen ? (
                      <span className="text-xs font-medium text-forest">On site now</span>
                    ) : (
                      <VerificationBadge verification={v.verification} />
                    )}
                    <ConfirmationChip confirmation={v.confirmation} isOpen={v.isOpen} />
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
