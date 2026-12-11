import { BuildingIcon, CalendarCheckIcon, MapPinIcon } from "lucide-react";
import { EmptyState, PageHeader } from "@/components/portal";
import { EmployeeAvatar } from "@/components/portal/client/employee-avatar";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { requireUser } from "@/lib/portal/auth";
import { listClientSites } from "@/lib/portal/data/client-portal";
import { todayPk } from "@/lib/portal/dates";
import { getDb } from "@/lib/portal/db";
import { formatDate } from "@/lib/portal/format";

export const dynamic = "force-dynamic";

export default async function ClientSitesPage() {
  const user = await requireUser("client");
  const sites = user.clientId ? await listClientSites(getDb(), user.clientId, todayPk()) : [];
  return (
    <div className="space-y-6">
      <PageHeader title="Your sites" description="The premises we look after for you." />
      {sites.length === 0 ? (
        <EmptyState icon={<BuildingIcon />} title="No sites yet" description="Your sites will appear here once they are set up." />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {sites.map((s) => (
            <Card key={s.id} className="gap-4 p-4 md:p-6">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="font-heading truncate text-base font-semibold">{s.name}</h2>
                  <p className="mt-1 flex items-start gap-1.5 text-sm text-muted-foreground">
                    <MapPinIcon className="mt-0.5 size-3.5 shrink-0" />
                    <span>{s.address}</span>
                  </p>
                </div>
                <Badge
                  variant="outline"
                  className={s.isActive ? "border-forest/30 bg-forest-light text-forest" : "text-muted-foreground"}
                >
                  {s.isActive ? "Active" : "Inactive"}
                </Badge>
              </div>
              <div className="flex items-center justify-between gap-3 border-t pt-4">
                <div>
                  <p className="text-xs text-muted-foreground">Assigned today</p>
                  {s.staff.length === 0 ? (
                    <p className="text-sm">No technician assigned</p>
                  ) : (
                    <div className="mt-1 flex items-center gap-2">
                      <div className="flex -space-x-2">
                        {s.staff.slice(0, 4).map((st) => (
                          <EmployeeAvatar key={st.employeeId} employeeId={st.employeeId} name={st.fullName} hasPhoto={st.hasPhoto} className="size-8" />
                        ))}
                      </div>
                      <span className="text-sm">
                        {s.staff.length === 1 ? s.staff[0].fullName : `${s.staff.length} technicians`}
                      </span>
                    </div>
                  )}
                </div>
                <div className="text-right">
                  <p className="text-xs text-muted-foreground">Last visit</p>
                  <p className="flex items-center justify-end gap-1.5 text-sm">
                    <CalendarCheckIcon className="size-3.5 text-forest" />
                    {s.lastVisitDate ? formatDate(s.lastVisitDate) : "No visits yet"}
                  </p>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
