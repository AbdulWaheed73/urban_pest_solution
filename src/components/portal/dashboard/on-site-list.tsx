import Link from "next/link";
import { ArrowRightIcon, TriangleAlertIcon, UserRoundXIcon } from "lucide-react";
import { EmptyState, SectionCard } from "@/components/portal";
import { EmployeeAvatar } from "@/components/portal/employees/employee-avatar";
import { elapsedMinutes } from "@/lib/portal/dashboard";
import type { DashboardOnSite } from "@/lib/portal/data/dashboard";
import { formatDuration } from "@/lib/portal/format";

const MAX_ROWS = 6;

export function OnSiteList({ items, expected, now }: { items: DashboardOnSite[]; expected: number; now: number }) {
  const shown = items.slice(0, MAX_ROWS);
  const extra = items.length - shown.length;
  return (
    <SectionCard
      title="On site right now"
      description={items.length > 0 ? `${items.length} checked in, ${expected} expected today` : `${expected} expected today`}
    >
      {items.length === 0 ? (
        <EmptyState icon={<UserRoundXIcon />} title="Nobody is checked in" description="Technicians appear here the moment they check in." />
      ) : (
        <ul className="-my-2 divide-y">
          {shown.map((v) => (
            <li key={v.visitId} className="flex items-center gap-3 py-3">
              <EmployeeAvatar employee={v.employee} />
              <div className="min-w-0 flex-1">
                <p className="flex items-center gap-1.5 truncate text-sm font-medium">
                  <Link href={`/admin/employees/${v.employee.id}`} className="truncate hover:underline">
                    {v.employee.fullName}
                  </Link>
                  {v.verification !== "verified" && (
                    <TriangleAlertIcon className="size-3.5 shrink-0 text-destructive" aria-label={`Check-in ${v.verification}`} />
                  )}
                </p>
                <p className="truncate text-xs text-muted-foreground">
                  {v.client.name} · {v.site.name}
                </p>
              </div>
              <p className="shrink-0 text-right text-xs tabular-nums text-muted-foreground">
                {v.checkInAt === null ? "—" : formatDuration(elapsedMinutes(v.checkInAt, now))}
              </p>
            </li>
          ))}
        </ul>
      )}
      {extra > 0 && (
        <Link href="/admin/visits?status=open" className="mt-3 flex items-center gap-1 text-xs font-medium text-forest hover:underline">
          +{extra} more <ArrowRightIcon className="size-3" />
        </Link>
      )}
    </SectionCard>
  );
}
