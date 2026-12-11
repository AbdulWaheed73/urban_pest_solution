import Link from "next/link";
import { ClockIcon } from "lucide-react";
import { formatDate, formatDuration } from "@/lib/portal/format";
import type { Verification } from "@/lib/portal/schema/visits";
import { VerificationBadge } from "./visit-status";
import { formatTimeRange } from "./visit-format";

export interface TimelineVisit {
  id: string;
  date: string;
  status: "open" | "closed" | "auto_closed";
  verification: Verification;
  siteName: string;
  checkInAt: number | null;
  checkOutAt: number | null;
  durationMin: number | null;
  inPhotoId: string | null;
  outPhotoId: string | null;
  /** Optional line under the site, e.g. the employee name. */
  subtitle?: string;
}

export interface VisitTimelineProps {
  visits: TimelineVisit[];
  /** Link target per visit; omit for non-clickable rows. */
  hrefFor?: (visit: TimelineVisit) => string;
  emptyText?: string;
}

function Thumb({ photoId, alt }: { photoId: string | null; alt: string }) {
  if (!photoId) return <span className="size-12 shrink-0 rounded-md bg-muted" aria-hidden />;
  return (
    // eslint-disable-next-line @next/next/no-img-element -- project rule: plain img, never next/image
    <img
      src={`/api/portal/photos/${photoId}?size=thumb`}
      alt={alt}
      loading="lazy"
      className="size-12 shrink-0 rounded-md bg-muted object-cover"
    />
  );
}

/** Pure presentational: visits grouped by date (input order preserved), newest group first as given. */
export function groupByDate(visits: TimelineVisit[]): Array<{ date: string; items: TimelineVisit[] }> {
  const groups: Array<{ date: string; items: TimelineVisit[] }> = [];
  for (const v of visits) {
    const last = groups[groups.length - 1];
    if (last && last.date === v.date) last.items.push(v);
    else groups.push({ date: v.date, items: [v] });
  }
  return groups;
}

export function VisitTimeline({ visits, hrefFor, emptyText = "No visits yet." }: VisitTimelineProps) {
  if (visits.length === 0) return <p className="text-sm text-muted-foreground">{emptyText}</p>;
  return (
    <div className="space-y-6">
      {groupByDate(visits).map((group) => (
        <section key={group.date} aria-label={formatDate(group.date)} className="space-y-2">
          <h3 className="text-sm font-semibold text-muted-foreground">{formatDate(group.date)}</h3>
          <ul className="space-y-2 border-l pl-4">
            {group.items.map((v) => {
              const body = (
                <div className="flex items-center gap-3">
                  <div className="flex gap-1.5">
                    <Thumb photoId={v.inPhotoId} alt={`Check-in photo at ${v.siteName}`} />
                    {v.outPhotoId && <Thumb photoId={v.outPhotoId} alt={`Check-out photo at ${v.siteName}`} />}
                  </div>
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <p className="truncate text-sm font-medium">{v.siteName}</p>
                    {v.subtitle && <p className="truncate text-xs text-muted-foreground">{v.subtitle}</p>}
                    <p className="flex items-center gap-1 text-xs text-muted-foreground tabular-nums">
                      <ClockIcon className="size-3" aria-hidden />
                      {formatTimeRange(v.checkInAt, v.checkOutAt, v.status === "open")}
                      {v.durationMin !== null && v.checkOutAt !== null && <span>· {formatDuration(v.durationMin)}</span>}
                    </p>
                  </div>
                  <VerificationBadge verification={v.verification} />
                </div>
              );
              const href = hrefFor?.(v);
              return (
                <li key={v.id} className="relative rounded-lg border bg-card p-3">
                  <span className="absolute top-1/2 -left-[21px] size-2.5 -translate-y-1/2 rounded-full border-2 border-background bg-forest" aria-hidden />
                  {href ? (
                    <Link href={href} className="block rounded-md outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
                      {body}
                    </Link>
                  ) : (
                    body
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}
