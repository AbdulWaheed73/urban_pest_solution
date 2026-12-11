import Link from "next/link";
import { BuildingIcon, CalendarCheckIcon, HardHatIcon, ShieldAlertIcon, UserRoundCheckIcon } from "lucide-react";
import { EmptyState, SectionCard, StatCard } from "@/components/portal";
import { ClientLogo } from "@/components/portal/client/client-logo";
import { EmployeeAvatar } from "@/components/portal/client/employee-avatar";
import { VerificationBadge } from "@/components/portal/client/verification-badge";
import { WelcomeCard } from "@/components/portal/client/welcome-card";
import { requireUser } from "@/lib/portal/auth";
import { formatSince, formatTimeRange } from "@/lib/portal/client-portal";
import { getClientDashboard } from "@/lib/portal/data/client-portal";
import { todayPk } from "@/lib/portal/dates";
import { getDb } from "@/lib/portal/db";
import { formatDate } from "@/lib/portal/format";

export const dynamic = "force-dynamic";

export default async function ClientDashboard() {
  const user = await requireUser("client");
  const data = user.clientId ? await getClientDashboard(getDb(), user.clientId, todayPk()) : null;
  if (!data) {
    return <EmptyState icon={<BuildingIcon />} title="Your account is being set up" description="Please contact Urban Pest Solution if this message stays." />;
  }
  const { client, stats, todayOnSite, recentVisits } = data;

  return (
    <div className="space-y-6">
      <header className="flex items-center gap-4">
        <ClientLogo clientId={client.id} name={client.name} hasLogo={!!client.logoKey} className="size-14" />
        <div className="min-w-0">
          <p className="text-sm text-muted-foreground">Welcome back</p>
          <h1 className="font-heading truncate text-2xl font-semibold tracking-tight md:text-3xl">{client.name}</h1>
        </div>
      </header>

      <WelcomeCard />

      <div className="grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-4">
        <StatCard
          label="Sites"
          value={stats.sites}
          hint={`${stats.activeSites} active`}
          icon={<BuildingIcon />}
        />
        <StatCard
          label="Technicians assigned"
          value={stats.staffToday}
          hint="Serving your sites today"
          icon={<HardHatIcon />}
        />
        <StatCard
          label="Visits this month"
          value={stats.visitsThisMonth}
          icon={<CalendarCheckIcon />}
        />
        <StatCard
          label="Awaiting your confirmation"
          value={stats.awaitingConfirmation}
          hint="Visits from the last 30 days"
          icon={<ShieldAlertIcon />}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-5">
        <div className="lg:col-span-2">
          <SectionCard title="On site right now" description="Technicians currently at your premises">
            {todayOnSite.length === 0 ? (
              <EmptyState icon={<UserRoundCheckIcon />} title="No technician on site at the moment" description="You will see them here as soon as they arrive." />
            ) : (
              <ul className="divide-y">
                {todayOnSite.map((o) => (
                  <li key={o.visitId} className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
                    <EmployeeAvatar employeeId={o.employee.id} name={o.employee.fullName} hasPhoto={!!o.employee.photoKey} className="size-11" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{o.employee.fullName}</p>
                      <p className="truncate text-xs text-muted-foreground">{o.site.name}</p>
                    </div>
                    <div className="text-right">
                      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-forest">
                        <span className="size-2 rounded-full bg-forest" aria-hidden />
                        On site
                      </span>
                      {o.checkInAt !== null && <p className="text-xs text-muted-foreground">{formatSince(o.checkInAt)}</p>}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </SectionCard>
        </div>

        <div className="lg:col-span-3">
          <SectionCard
            title="Recent visits"
            description="Your latest completed visits"
            actions={
              <Link href="/client/visits" className="text-sm font-medium text-forest hover:underline">
                View all
              </Link>
            }
          >
            {recentVisits.length === 0 ? (
              <EmptyState icon={<CalendarCheckIcon />} title="No visits yet" description="Completed visits will appear here with their photos." />
            ) : (
              <ul className="divide-y">
                {recentVisits.map((v) => (
                  <li key={v.id}>
                    <Link
                      href={`/client/visits/${v.id}`}
                      className="-mx-2 flex items-center gap-3 rounded-lg px-2 py-3 transition-colors hover:bg-muted/60"
                    >
                      <span className="flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-muted">
                        {v.inPhotoId && (
                          // eslint-disable-next-line @next/next/no-img-element -- project rule: plain img
                          <img
                            src={`/api/portal/photos/${v.inPhotoId}?size=thumb`}
                            alt={`Visit photo, ${v.site.name}`}
                            loading="lazy"
                            className="size-full object-cover"
                          />
                        )}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium">{v.site.name}</p>
                        <p className="truncate text-xs text-muted-foreground">
                          {formatDate(v.date)} &middot; {v.employee.fullName}
                        </p>
                        <p className="text-xs text-muted-foreground">{formatTimeRange(v.checkInAt, v.checkOutAt)}</p>
                      </div>
                      <VerificationBadge verification={v.verification} />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </SectionCard>
        </div>
      </div>
    </div>
  );
}
