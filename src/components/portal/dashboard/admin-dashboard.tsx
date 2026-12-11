"use client";

import * as React from "react";
import { AlertCircleIcon, CalendarClockIcon, MapPinIcon, ShieldAlertIcon, UsersIcon, WalletIcon } from "lucide-react";
import { EmptyState, SectionCard, StatCard } from "@/components/portal";
import { SitesMapLazy } from "@/components/portal/map/sites-map-lazy";
import { Button } from "@/components/ui/button";
import { useDashboard } from "@/hooks/portal/use-dashboard";
import { displayName, greetingForHour, longPkDate, pkHour, SITE_STATUS_LABEL, type SiteMapStatus } from "@/lib/portal/dashboard";
import type { AdminDashboard as DashboardData } from "@/lib/portal/data/dashboard";
import { formatPKR } from "@/lib/portal/format";
import { cn } from "@/lib/utils";
import { ActivityFeed } from "./activity-feed";
import { AttentionList } from "./attention-list";
import { GetStarted } from "./get-started";
import { OnSiteList } from "./on-site-list";
import { QuickActions } from "./quick-actions";
import { useNow } from "./use-now";
import { WeekStrip } from "./week-strip";

const LEGEND: Array<{ status: SiteMapStatus; dot: string }> = [
  { status: "on_site", dot: "bg-forest" },
  { status: "visited_today", dot: "bg-amber" },
  { status: "expected", dot: "border-2 border-muted-foreground bg-background" },
  { status: "idle", dot: "bg-muted-foreground/60" },
];

function ago(ms: number): string {
  const s = Math.max(0, Math.round(ms / 1000));
  if (s < 5) return "just now";
  if (s < 60) return `${s}s ago`;
  const m = Math.round(s / 60);
  return m < 60 ? `${m}m ago` : `${Math.round(m / 60)}h ago`;
}

export function AdminDashboard({ initialData, email }: { initialData: DashboardData; email: string }) {
  const query = useDashboard(initialData);
  const { isError, refetch } = query;
  // The shared query client outlives requests on the server and may hold an older payload: never render anything older than the page's own.
  const data = query.data && query.data.generatedAt >= initialData.generatedAt ? query.data : initialData;
  const now = useNow(initialData.generatedAt);
  // Every payload carries its own server timestamp, so server and client render the same text.
  const updatedAt = data.generatedAt;

  const { todayStats: t, attention: a, finance: f } = data;
  const needs = a.awaitingReview + a.disputed;
  const counts = new Map<SiteMapStatus, number>();
  for (const s of data.sites) counts.set(s.status, (counts.get(s.status) ?? 0) + 1);

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
        <div className="space-y-1">
          <h1 className="font-heading text-2xl font-semibold tracking-tight md:text-3xl">
            {greetingForHour(pkHour(now))}, {displayName(email)}
          </h1>
          <p className="text-sm text-muted-foreground">{longPkDate(now)}</p>
        </div>
        {isError ? (
          <Button variant="outline" size="sm" onClick={() => void refetch()}>
            <AlertCircleIcon className="text-destructive" /> Update failed. Retry
          </Button>
        ) : (
          <p className="flex items-center gap-2 rounded-full bg-muted px-3 py-1 text-xs text-muted-foreground">
            <span className="relative flex size-2">
              <span className="absolute inline-flex size-full animate-ping rounded-full bg-forest opacity-40 motion-reduce:hidden" />
              <span className="relative inline-flex size-2 rounded-full bg-forest" />
            </span>
            Live · updated {ago(now - updatedAt)}
          </p>
        )}
      </header>

      {data.firstRun && <GetStarted />}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="On site now"
          value={<span className="tabular-nums">{data.onSiteNow.count}</span>}
          hint={`of ${t.employeesExpected} expected today`}
          icon={<UsersIcon />}
        />
        <StatCard
          label="Needs attention"
          value={<span className="tabular-nums">{needs}</span>}
          hint={`${a.awaitingReview} to review · ${a.disputed} ${a.disputed === 1 ? "dispute" : "disputes"}`}
          icon={<ShieldAlertIcon />}
        />
        <StatCard
          label="Receivable outstanding"
          value={<span className="whitespace-nowrap text-2xl tabular-nums">{formatPKR(f.totalOutstanding)}</span>}
          hint={`${formatPKR(f.overdueAmount)} overdue · ${f.clientsOverdue} ${f.clientsOverdue === 1 ? "client" : "clients"}`}
          icon={<WalletIcon />}
        />
        <StatCard
          label="Due in 7 days"
          value={<span className="whitespace-nowrap text-2xl tabular-nums">{formatPKR(f.dueNext7d)}</span>}
          hint={f.payrollDraftNet === null ? "Scheduled client payments" : `Payroll draft ${formatPKR(f.payrollDraftNet)}`}
          icon={<CalendarClockIcon />}
        />
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <SectionCard title="Live map" description={`${data.sites.length} active ${data.sites.length === 1 ? "site" : "sites"}`}>
            {data.sites.length === 0 ? (
              <EmptyState icon={<MapPinIcon />} title="No sites yet" description="Add a site to a client and it will show up here." />
            ) : (
              <div className="space-y-3">
                <SitesMapLazy sites={data.sites} />
                <ul className="flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-muted-foreground" aria-label="Map legend">
                  {LEGEND.map((l) => (
                    <li key={l.status} className="flex items-center gap-1.5">
                      <span className={cn("size-3 rounded-full", l.dot)} />
                      {SITE_STATUS_LABEL[l.status]}
                      <span className="tabular-nums">({counts.get(l.status) ?? 0})</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </SectionCard>
        </div>
        <div className="space-y-6">
          <OnSiteList items={data.onSiteNow.items} expected={t.employeesExpected} now={now} />
          <AttentionList attention={a} />
        </div>
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-2">
        <WeekStrip days={data.weekTrend} today={t} />
        <ActivityFeed items={data.recentActivity} now={now} />
      </div>

      <QuickActions />
    </div>
  );
}
