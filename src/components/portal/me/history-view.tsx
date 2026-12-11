"use client";

import { useEffect, useMemo, useState } from "react";
import { HistoryIcon } from "lucide-react";
import { EmptyState } from "@/components/portal";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useHistory, type HistoryRow } from "@/hooks/portal/use-me";
import { todayPk } from "@/lib/portal/dates";
import { formatDuration } from "@/lib/portal/format";
import { dayGroupLabel, formatClock, groupByDate } from "@/lib/portal/me-helpers";
import { VerificationChip } from "./verification-chip";

function HistorySkeleton() {
  return (
    <div className="space-y-3" aria-busy="true" aria-label="Loading history">
      {[0, 1, 2, 3].map((i) => (
        <div key={i} className="flex items-center gap-3 rounded-2xl p-3 ring-1 ring-foreground/10">
          <Skeleton className="size-14 rounded-xl" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-4 w-40" />
            <Skeleton className="h-3 w-28" />
          </div>
        </div>
      ))}
    </div>
  );
}

function VisitRow({ v }: { v: HistoryRow }) {
  const photo = v.inPhotoId;
  const range = v.checkInAt
    ? v.checkOutAt
      ? `${formatClock(v.checkInAt)} – ${formatClock(v.checkOutAt)}`
      : v.status === "open"
        ? `${formatClock(v.checkInAt)} – now`
        : formatClock(v.checkInAt)
    : "";
  return (
    <li className="flex items-center gap-3 rounded-2xl bg-card p-3 ring-1 ring-foreground/10">
      {photo ? (
        // eslint-disable-next-line @next/next/no-img-element -- project rule: plain img, never next/image
        <img
          src={`/api/portal/photos/${photo}?size=thumb`}
          alt={`Check-in photo at ${v.siteName}`}
          loading="lazy"
          className="size-14 shrink-0 rounded-xl bg-muted object-cover"
        />
      ) : (
        <div className="size-14 shrink-0 rounded-xl bg-muted" aria-hidden />
      )}
      <div className="min-w-0 flex-1 space-y-1">
        <p className="truncate text-base leading-tight font-semibold">{v.siteName}</p>
        <p className="truncate text-sm text-muted-foreground">
          {range}
          {v.durationMin != null && v.status !== "open" && v.durationMin > 0 ? ` · ${formatDuration(v.durationMin)}` : ""}
        </p>
        <VerificationChip value={v.verification} />
      </div>
    </li>
  );
}

export function HistoryView() {
  const [page, setPage] = useState(1);
  const [rows, setRows] = useState<HistoryRow[]>([]);
  const { data, isPending, isError, isFetching, refetch } = useHistory(page);

  useEffect(() => {
    if (!data) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- accumulate pages as they arrive
    setRows((prev) => {
      if (data.page === 1) return data.items;
      const seen = new Set(prev.map((r) => r.id));
      return [...prev, ...data.items.filter((r) => !seen.has(r.id))];
    });
  }, [data]);

  const groups = useMemo(() => groupByDate(rows), [rows]);
  const today = todayPk();
  const hasMore = data ? data.page * data.pageSize < data.total : false;

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-semibold tracking-tight">History</h1>
      {isError ? (
        <EmptyState
          icon={<HistoryIcon />}
          title="Couldn't load history"
          action={<Button className="h-11" onClick={() => void refetch()}>Retry</Button>}
        />
      ) : isPending && rows.length === 0 ? (
        <HistorySkeleton />
      ) : rows.length === 0 && data?.total === 0 ? (
        <EmptyState icon={<HistoryIcon />} title="No visits yet" description="Your check-ins will show up here." />
      ) : (
        <>
          {groups.map((g) => (
            <section key={g.date} className="space-y-2">
              <h2 className="px-1 text-sm font-semibold text-muted-foreground">{dayGroupLabel(g.date, today)}</h2>
              <ul className="space-y-2">
                {g.rows.map((v) => (
                  <VisitRow key={v.id} v={v} />
                ))}
              </ul>
            </section>
          ))}
          {hasMore ? (
            <Button
              variant="outline"
              className="h-12 w-full rounded-xl text-base"
              disabled={isFetching}
              onClick={() => setPage((p) => p + 1)}
            >
              {isFetching ? "Loading…" : "Load more"}
            </Button>
          ) : null}
        </>
      )}
    </div>
  );
}
