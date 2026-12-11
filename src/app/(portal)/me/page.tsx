import { eq } from "drizzle-orm";
import { getDb, schema } from "@/lib/portal/db";
import { requireUser } from "@/lib/portal/auth";
import { todayPk } from "@/lib/portal/dates";
import { formatLongDay } from "@/lib/portal/me-helpers";
import { TodayView } from "@/components/portal/me/today-view";

export const metadata = { title: "Today" };

export default async function MeToday() {
  const user = await requireUser("employee");
  let firstName = user.email.split("@")[0];
  if (user.employeeId) {
    const emp = await getDb()
      .select({ fullName: schema.employees.fullName })
      .from(schema.employees)
      .where(eq(schema.employees.id, user.employeeId))
      .get();
    if (emp) firstName = emp.fullName.split(" ")[0];
  }
  return <TodayView firstName={firstName} dateLabel={formatLongDay(todayPk())} />;
}
