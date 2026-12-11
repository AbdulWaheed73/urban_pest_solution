"use client";

import Link from "next/link";
import { useState } from "react";
import { ImageIcon } from "lucide-react";
import { EmptyState, PhotoStamp } from "@/components/portal";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { useClientPhotosList } from "@/hooks/portal/use-client-visits";
import { groupByDateKey } from "@/lib/portal/client-visits";
import type { ClientPhotoRow } from "@/lib/portal/data/client-visits";
import { formatDate } from "@/lib/portal/format";
import { formatClock } from "@/lib/portal/client-portal";
import { FilterBar } from "./filter-bar";
import { useVisitFilters } from "./use-visit-filters";

const KIND = { in: "Arrival", out: "Departure" } as const;

export function PhotosView({ today, sites }: { today: string; sites: Array<{ id: string; name: string }> }) {
  const { range, siteId, setParam } = useVisitFilters(today);
  const q = useClientPhotosList({ from: range.from, to: range.to, siteId: siteId || undefined });
  const [open, setOpen] = useState<ClientPhotoRow | null>(null);
  const items = q.data?.pages.flatMap((p) => p.items) ?? [];

  return (
    <div className="space-y-6">
      <FilterBar
        month={range.month}
        currentMonth={today.slice(0, 7)}
        siteId={siteId}
        sites={sites}
        onMonth={(m) => setParam("month", m === today.slice(0, 7) ? null : m)}
        onSite={(id) => setParam("site", id)}
      />
      {q.isPending ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4" aria-busy="true">
          {Array.from({ length: 8 }).map((_, i) => (
            <Skeleton key={i} className="aspect-[4/3] rounded-xl" />
          ))}
        </div>
      ) : q.isError ? (
        <EmptyState
          title="We could not load your photos"
          description="Please check your connection and try again."
          action={<Button variant="outline" onClick={() => void q.refetch()}>Try again</Button>}
        />
      ) : items.length === 0 ? (
        <EmptyState icon={<ImageIcon />} title="No photos in this period." description="Photos appear after each visit." />
      ) : (
        <>
          {groupByDateKey(items).map((g) => (
            <section key={g.date} aria-label={formatDate(g.date)} className="space-y-3">
              <h2 className="text-sm font-semibold text-muted-foreground">{formatDate(g.date)}</h2>
              <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                {g.items.map((p) => (
                  <li key={p.photoId}>
                    <button
                      type="button"
                      onClick={() => setOpen(p)}
                      className="group block w-full overflow-hidden rounded-xl border bg-card text-left outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element -- project rule: plain img, never next/image */}
                      <img
                        src={`/api/portal/photos/${p.photoId}?size=thumb`}
                        alt={`${KIND[p.type]} photo at ${p.site.name}`}
                        loading="lazy"
                        className="aspect-[4/3] w-full bg-muted object-cover transition-transform group-hover:scale-[1.02]"
                      />
                      <span className="block p-2.5">
                        <span className="block truncate text-sm font-medium">{p.site.name}</span>
                        <span className="block truncate text-xs text-muted-foreground">
                          {KIND[p.type]} &middot; {formatClock(p.takenAt)}
                        </span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ))}
          {q.hasNextPage && (
            <div className="flex justify-center">
              <Button variant="outline" disabled={q.isFetchingNextPage} onClick={() => void q.fetchNextPage()}>
                {q.isFetchingNextPage ? "Loading..." : "Load more"}
              </Button>
            </div>
          )}
        </>
      )}

      <Dialog open={!!open} onOpenChange={(o) => !o && setOpen(null)}>
        <DialogContent className="sm:max-w-3xl">
          <DialogTitle className="sr-only">Visit photo</DialogTitle>
          <DialogDescription className="sr-only">Full-size photo from your visit</DialogDescription>
          {open && (
            <div className="space-y-3">
              <PhotoStamp
                src={`/api/portal/photos/${open.photoId}`}
                alt={`${KIND[open.type]} photo at ${open.site.name}`}
                site={open.site.name}
                employee={open.employee.fullName}
                timeMs={open.takenAt}
              />
              <div className="flex justify-end">
                <Button variant="outline" render={<Link href={`/client/visits/${open.visitId}`} />}>
                  View visit
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
