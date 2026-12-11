"use client";

import Link from "next/link";
import { useQueryClient } from "@tanstack/react-query";
import { CheckIcon, LogInIcon, LogOutIcon, MapPinIcon, MapPinnedIcon, RefreshCwIcon } from "lucide-react";
import { EmptyState } from "@/components/portal";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useNow, useToday, type TodayAssignment } from "@/hooks/portal/use-me";
import { formatDuration } from "@/lib/portal/format";
import { formatClock, formatElapsed } from "@/lib/portal/me-helpers";
import { cn } from "@/lib/utils";
import { StatusBanners } from "./status-banners";
import { VerificationChip } from "./verification-chip";

function TodaySkeleton() {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Loading today's sites">
      {[0, 1].map((i) => (
        <div key={i} className="space-y-4 rounded-2xl p-5 ring-1 ring-foreground/10">
          <Skeleton className="h-4 w-24" />
          <Skeleton className="h-7 w-48" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-14 w-full rounded-xl" />
        </div>
      ))}
    </div>
  );
}

function StatusRow({ a, now }: { a: TodayAssignment; now: number }) {
  const open = a.openVisit;
  const last = a.lastVisitToday;
  if (open) {
    return (
      <div className="flex items-center gap-2 text-sm">
        <span className="relative flex size-2.5">
          <span className="absolute inline-flex size-full animate-ping rounded-full bg-amber/60" />
          <span className="relative inline-flex size-2.5 rounded-full bg-amber" />
        </span>
        <span className="font-medium">
          {open.checkInAt ? `On site since ${formatClock(open.checkInAt)}` : "On site"}
        </span>
        {open.checkInAt ? (
          <span className="ml-auto font-mono text-base font-semibold tabular-nums text-forest" aria-label="Time on site">
            {formatElapsed(now - open.checkInAt)}
          </span>
        ) : null}
      </div>
    );
  }
  if (last && last.status !== "open" && last.verification !== "rejected") {
    return (
      <p className="flex items-center gap-2 text-sm font-medium">
        <CheckIcon className="size-4 text-amber" aria-hidden />
        Done{last.durationMin != null ? ` · ${formatDuration(last.durationMin)}` : ""}
      </p>
    );
  }
  return <p className="text-sm text-muted-foreground">Not started</p>;
}

/** On site first, then not started, then done for today. */
function rank(a: TodayAssignment): number {
  if (a.openVisit) return 0;
  const l = a.lastVisitToday;
  return l && l.status !== "open" && l.verification !== "rejected" ? 2 : 1;
}

function AssignmentCard({ a, now }: { a: TodayAssignment; now: number }) {
  const open = a.openVisit;
  const last = a.lastVisitToday;
  const verification = last?.verification ?? null;
  const rejected = !open && last?.verification === "rejected";
  const done = !open && !!last && last.status !== "open" && !rejected;
  const base = `/me/check/${a.assignmentId}`;
  return (
    <article className={cn("space-y-4 rounded-2xl bg-card p-5 ring-1 ring-foreground/10", open && "ring-2 ring-forest/40")}>
      <header className="space-y-1">
        <p className="text-sm text-muted-foreground">{a.client.name}</p>
        <h2 className="text-xl leading-tight font-semibold tracking-tight">{a.site.name}</h2>
        <p className="flex items-start gap-1.5 text-sm text-muted-foreground">
          <MapPinIcon className="mt-0.5 size-4 shrink-0" aria-hidden />
          <span>{a.site.address}</span>
        </p>
      </header>
      <div className="space-y-2.5 border-t pt-4">
        <StatusRow a={a} now={now} />
        {verification ? <VerificationChip value={verification} /> : null}
        {rejected ? <p className="text-sm text-muted-foreground">That check-in was rejected. You can try again.</p> : null}
      </div>
      {open ? (
        <Button size="lg" render={<Link href={`${base}?type=out`} />} className="h-14 w-full rounded-xl text-base">
          <LogOutIcon data-icon="inline-start" className="size-5" />
          Check out
        </Button>
      ) : done ? (
        <div className="space-y-2">
          <Button size="lg" disabled className="h-14 w-full rounded-xl text-base">
            <CheckIcon data-icon="inline-start" className="size-5" />
            Checked out
          </Button>
          <Link href={`${base}?type=in`} className="flex h-11 items-center justify-center text-sm font-medium text-primary">
            Check in again
          </Link>
        </div>
      ) : (
        <Button size="lg" render={<Link href={`${base}?type=in`} />} className="h-14 w-full rounded-xl text-base">
          <LogInIcon data-icon="inline-start" className="size-5" />
          {rejected ? "Try check in again" : "Check in"}
        </Button>
      )}
    </article>
  );
}

export function TodayView({ firstName, dateLabel }: { firstName: string; dateLabel: string }) {
  const qc = useQueryClient();
  const { data, isPending, isError, isFetching, refetch } = useToday();
  const live = !!data?.items.some((i) => i.openVisit);
  const now = useNow(live);
  return (
    <div className="space-y-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="truncate text-2xl font-semibold tracking-tight">Hi, {firstName}</h1>
          <p className="text-sm text-muted-foreground">{dateLabel}</p>
        </div>
        <Button
          variant="outline"
          size="icon"
          aria-label="Refresh"
          className="size-11 shrink-0 rounded-full"
          onClick={() => {
            void qc.invalidateQueries({ queryKey: ["me"] });
          }}
        >
          <RefreshCwIcon className={cn("size-5", isFetching && "animate-spin")} />
        </Button>
      </div>
      <StatusBanners />
      {isPending ? (
        <TodaySkeleton />
      ) : isError ? (
        <EmptyState
          icon={<MapPinnedIcon />}
          title="Couldn't load your sites"
          description="Check your connection and try again."
          action={<Button className="h-11" onClick={() => void refetch()}>Retry</Button>}
        />
      ) : data.items.length === 0 ? (
        <EmptyState
          icon={<MapPinnedIcon />}
          title="No sites assigned today"
          description="Ask your supervisor if this is unexpected."
        />
      ) : (
        <div className="space-y-4">
          {[...data.items].sort((x, y) => rank(x) - rank(y)).map((a) => (
            <AssignmentCard key={a.assignmentId} a={a} now={now} />
          ))}
        </div>
      )}
    </div>
  );
}
