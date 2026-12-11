import { SectionCard } from "@/components/portal";
import { weekdayShort, type WeekDay } from "@/lib/portal/dashboard";
import type { DashboardToday } from "@/lib/portal/data/dashboard";
import { cn } from "@/lib/utils";

const BAR_AREA = 112; // px

/** Seven days of visits as plain-div bars: today solid, earlier days muted, flagged share overlaid at the base. */
export function WeekStrip({ days, today }: { days: WeekDay[]; today: DashboardToday }) {
  const max = Math.max(1, ...days.map((d) => d.visits));
  const total = days.reduce((s, d) => s + d.visits, 0);
  const flagged = days.reduce((s, d) => s + d.flagged, 0);
  // Attendance is derived by the nightly job, so before it runs the row would only show zeros.
  const showPresent = days.some((d) => d.present > 0);
  return (
    <SectionCard title="This week" description={`${total} visits, ${flagged} flagged in the last 7 days`}>
      <div
        role="img"
        aria-label={`Visits per day: ${days.map((d) => `${weekdayShort(d.date)} ${d.visits}`).join(", ")}`}
        className="grid grid-cols-7 gap-2 sm:gap-3"
      >
        {days.map((d, i) => {
          const isToday = i === days.length - 1;
          const h = d.visits === 0 ? 0 : Math.max(6, Math.round((d.visits / max) * BAR_AREA));
          const fh = d.visits === 0 ? 0 : Math.round((d.flagged / d.visits) * h);
          return (
            <div key={d.date} className="flex flex-col items-center gap-1.5">
              <span className={cn("text-xs tabular-nums", isToday ? "font-semibold" : "text-muted-foreground")}>{d.visits}</span>
              <div className="flex items-end" style={{ height: BAR_AREA }}>
                {d.visits === 0 ? (
                  <div className="h-0.5 w-6 rounded-full bg-border sm:w-9" />
                ) : (
                  <div
                    className={cn("relative flex w-6 flex-col justify-end overflow-hidden rounded-t-md sm:w-9", isToday ? "bg-forest" : "bg-forest/25")}
                    style={{ height: h }}
                  >
                    {fh > 0 && <div className="w-full bg-destructive/75" style={{ height: fh }} title={`${d.flagged} flagged`} />}
                  </div>
                )}
              </div>
              <span className={cn("text-xs", isToday ? "font-semibold" : "text-muted-foreground")}>{isToday ? "Today" : weekdayShort(d.date)}</span>
              {showPresent && (
                <span className="text-[11px] tabular-nums text-muted-foreground" title="Employees marked present">
                  {d.present} <span className="sr-only">present</span>
                </span>
              )}
            </div>
          );
        })}
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 border-t pt-3 text-xs text-muted-foreground">
        <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-forest/25" /> Visits</span>
        <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-destructive/75" /> Flagged</span>
        {showPresent && <span>Bottom number: employees present</span>}
      </div>
      <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 border-t pt-4 sm:grid-cols-4">
        {[
          { label: "Visits today", value: today.visitsToday },
          { label: "Not yet arrived", value: today.notYetArrived },
          { label: "Flagged today", value: today.flaggedToday },
          { label: "Marked present", value: today.present },
        ].map((x) => (
          <div key={x.label}>
            <dd className="font-heading text-xl font-semibold tabular-nums">{x.value}</dd>
            <dt className="text-xs text-muted-foreground">{x.label}</dt>
          </div>
        ))}
      </dl>
    </SectionCard>
  );
}
