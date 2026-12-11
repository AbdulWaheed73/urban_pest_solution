import { UsersIcon } from "lucide-react";
import { EmptyState, PageHeader } from "@/components/portal";
import { EmployeeAvatar } from "@/components/portal/client/employee-avatar";
import { Card } from "@/components/ui/card";
import { requireUser } from "@/lib/portal/auth";
import { listClientStaff } from "@/lib/portal/data/client-portal";
import { todayPk } from "@/lib/portal/dates";
import { getDb } from "@/lib/portal/db";
import { formatDate } from "@/lib/portal/format";

export const dynamic = "force-dynamic";

export default async function ClientStaffPage() {
  const user = await requireUser("client");
  const groups = user.clientId ? await listClientStaff(getDb(), user.clientId, todayPk()) : [];
  const any = groups.some((g) => g.staff.length > 0);
  return (
    <div className="space-y-6">
      <PageHeader title="Your technicians" description="The people currently assigned to your sites." />
      {!any ? (
        <EmptyState icon={<UsersIcon />} title="No technicians assigned yet" description="Assigned technicians will appear here, grouped by site." />
      ) : (
        groups
          .filter((g) => g.staff.length > 0)
          .map((g) => (
            <section key={g.site.id} className="space-y-3">
              <h2 className="font-heading text-lg font-semibold">{g.site.name}</h2>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {g.staff.map((st) => (
                  <Card key={st.employeeId} className="flex-row items-center gap-4 p-4">
                    <EmployeeAvatar employeeId={st.employeeId} name={st.fullName} hasPhoto={!!st.photoKey} className="size-14" />
                    <div className="min-w-0">
                      <p className="truncate font-medium">{st.fullName}</p>
                      <p className="truncate text-sm text-muted-foreground">{st.designation ?? "Technician"}</p>
                      <p className="text-xs text-muted-foreground">Assigned since {formatDate(st.since)}</p>
                    </div>
                  </Card>
                ))}
              </div>
            </section>
          ))
      )}
    </div>
  );
}
