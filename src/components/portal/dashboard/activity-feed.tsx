import Link from "next/link";
import { HistoryIcon } from "lucide-react";
import { EmptyState, SectionCard } from "@/components/portal";
import type { DashboardActivity } from "@/lib/portal/data/dashboard";
import { formatRelative } from "@/lib/portal/format";

export function ActivityFeed({ items, now }: { items: DashboardActivity[]; now: number }) {
  return (
    <SectionCard title="Recent activity" description="Latest changes by your team">
      {items.length === 0 ? (
        <EmptyState icon={<HistoryIcon />} title="No activity yet" description="Changes to clients, employees and visits are logged here." />
      ) : (
        <ol className="relative -my-1 space-y-0.5 before:absolute before:top-3 before:bottom-3 before:left-[5px] before:w-px before:bg-border">
          {items.map((a) => {
            const body = (
              <>
                <span className="relative z-10 mt-1.5 size-[11px] shrink-0 rounded-full border-2 border-card bg-forest/60 ring-1 ring-border" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium">{a.label}</span>
                  <span className="block truncate text-xs text-muted-foreground">
                    {a.actorEmail ?? "System"} · {formatRelative(a.createdAt, now)}
                  </span>
                </span>
              </>
            );
            return (
              <li key={a.id}>
                {a.href ? (
                  <Link href={a.href} className="-mx-2 flex gap-3 rounded-lg px-2 py-1.5 transition-colors hover:bg-muted">
                    {body}
                  </Link>
                ) : (
                  <div className="-mx-2 flex gap-3 px-2 py-1.5">{body}</div>
                )}
              </li>
            );
          })}
        </ol>
      )}
    </SectionCard>
  );
}
