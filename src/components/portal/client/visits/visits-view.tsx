"use client";

import Link from "next/link";
import { CalendarCheckIcon } from "lucide-react";
import { EmptyState } from "@/components/portal";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useClientVisitsList } from "@/hooks/portal/use-client-visits";
import { ClientVisitTimeline } from "./client-visit-timeline";
import { FilterBar } from "./filter-bar";
import { useVisitFilters } from "./use-visit-filters";

export function VisitsView({ today, sites }: { today: string; sites: Array<{ id: string; name: string }> }) {
  const { range, siteId, status, setParam } = useVisitFilters(today);
  const q = useClientVisitsList({ from: range.from, to: range.to, siteId: siteId || undefined, status });
  const items = q.data?.pages.flatMap((p) => p.items) ?? [];
  const total = q.data?.pages[0]?.total ?? 0;

  return (
    <div className="space-y-6">
      <FilterBar
        month={range.month}
        currentMonth={today.slice(0, 7)}
        siteId={siteId}
        sites={sites}
        status={status}
        onMonth={(m) => setParam("month", m === today.slice(0, 7) ? null : m)}
        onSite={(id) => setParam("site", id)}
        onStatus={(s) => setParam("status", s)}
      />
      {q.isPending ? (
        <div className="space-y-2" aria-busy="true">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-[88px] rounded-xl" />
          ))}
        </div>
      ) : q.isError ? (
        <EmptyState
          title="We could not load your visits"
          description="Please check your connection and try again."
          action={<Button variant="outline" onClick={() => void q.refetch()}>Try again</Button>}
        />
      ) : items.length === 0 ? (
        <EmptyState
          icon={<CalendarCheckIcon />}
          title="No visits yet in this period."
          description={status !== "all" ? "Try another filter, or look at a different month." : "Try a different month."}
          action={
            status !== "all" || siteId ? (
              <Button variant="outline" render={<Link href="/client/visits" />}>Clear filters</Button>
            ) : undefined
          }
        />
      ) : (
        <>
          <ClientVisitTimeline visits={items} />
          <div className="flex flex-col items-center gap-2 pt-2">
            <p className="text-xs text-muted-foreground">
              Showing {items.length} of {total} visits
            </p>
            {q.hasNextPage && (
              <Button variant="outline" disabled={q.isFetchingNextPage} onClick={() => void q.fetchNextPage()}>
                {q.isFetchingNextPage ? "Loading..." : "Load more"}
              </Button>
            )}
          </div>
        </>
      )}
    </div>
  );
}
